import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import makeWASocket, {
  Browsers,
  BufferJSON,
  DisconnectReason,
  initAuthCreds,
  proto,
  type AuthenticationState,
  type SignalDataType,
  type SignalDataTypeMap,
  type WASocket,
} from "@whiskeysockets/baileys";
import type { Pool, RowDataPacket } from "mysql2/promise";
import QRCode from "qrcode";

type SessionStatus = "starting" | "qr" | "connected" | "reconnecting" | "disconnected" | "error";
type ClinicSession = {
  clinicId: string;
  pool: Pool;
  socket?: WASocket;
  status: SessionStatus;
  qr?: string;
  phoneNumber?: string;
  error?: string;
  starting?: boolean;
  pendingCredsWrite?: Promise<void>;
  reconnectAttempts?: number;
  logoutRequested?: boolean;
  reconnectTimer?: ReturnType<typeof setTimeout>;
};

declare global {
  // A clinic database owns its own encrypted Baileys auth state and socket.
  // eslint-disable-next-line no-var
  var __appointifyWhatsAppSessions: Map<string, ClinicSession> | undefined;
}

const sessions = globalThis.__appointifyWhatsAppSessions ??= new Map<string, ClinicSession>();

function encryptionKey() {
  const configured = process.env.PLATFORM_DATA_ENCRYPTION_KEY;
  if (!configured) throw new Error("Set PLATFORM_DATA_ENCRYPTION_KEY before linking WhatsApp.");
  const key = Buffer.from(configured, "base64");
  if (key.length !== 32) throw new Error("PLATFORM_DATA_ENCRYPTION_KEY must decode to 32 bytes.");
  return key;
}

function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

function decrypt(value: string) {
  const [version, iv, tag, ciphertext] = value.split(".");
  if (version !== "v1" || !iv || !tag || !ciphertext) throw new Error("Stored WhatsApp auth record is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

function serialize(value: unknown) {
  return encrypt(JSON.stringify(value, BufferJSON.replacer));
}

function deserialize<T>(value: string): T {
  return JSON.parse(decrypt(value), BufferJSON.reviver) as T;
}

async function createClinicAuthState(pool: Pool): Promise<{ state: AuthenticationState; saveCreds: () => Promise<void> }> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT encrypted_value FROM clinic_whatsapp_auth WHERE record_key = 'creds' LIMIT 1"
  );
  const creds = rows[0] ? deserialize<AuthenticationState["creds"]>(String(rows[0].encrypted_value)) : initAuthCreds();
  const state: AuthenticationState = {
    creds,
    keys: {
      get: async <T extends SignalDataType>(type: T, ids: string[]) => {
        const values: Record<string, SignalDataTypeMap[T]> = {};
        if (!ids.length) return values;
        const placeholders = ids.map(() => "?").join(",");
        const [keyRows] = await pool.execute<RowDataPacket[]>(
          `SELECT record_key, encrypted_value FROM clinic_whatsapp_auth WHERE record_key IN (${placeholders})`,
          ids.map((id) => `${type}:${id}`)
        );
        for (const row of keyRows) {
          const keyId = String(row.record_key).slice(type.length + 1);
          let value = deserialize<SignalDataTypeMap[T]>(String(row.encrypted_value));
          if (type === "app-state-sync-key" && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value as proto.Message.IAppStateSyncKeyData) as unknown as SignalDataTypeMap[T];
          }
          values[keyId] = value;
        }
        return values;
      },
      set: async (data) => {
        const connection = await pool.getConnection();
        try {
          await connection.beginTransaction();
          for (const [type, entries] of Object.entries(data) as [SignalDataType, Record<string, unknown>][]) {
            for (const [id, value] of Object.entries(entries)) {
              const recordKey = `${type}:${id}`;
              if (value === null) {
                await connection.execute("DELETE FROM clinic_whatsapp_auth WHERE record_key = ?", [recordKey]);
              } else if (value !== undefined) {
                await connection.execute(
                  `INSERT INTO clinic_whatsapp_auth (record_key, encrypted_value, updated_at)
                   VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE encrypted_value = VALUES(encrypted_value), updated_at = VALUES(updated_at)`,
                  [recordKey, serialize(value), new Date().toISOString()]
                );
              }
            }
          }
          await connection.commit();
        } catch (error) {
          await connection.rollback();
          throw error;
        } finally {
          connection.release();
        }
      },
      clear: async () => {
        await pool.execute("DELETE FROM clinic_whatsapp_auth");
      },
    },
  };

  return {
    state,
    saveCreds: async () => {
      await pool.execute(
        `INSERT INTO clinic_whatsapp_auth (record_key, encrypted_value, updated_at)
         VALUES ('creds', ?, ?) ON DUPLICATE KEY UPDATE encrypted_value = VALUES(encrypted_value), updated_at = VALUES(updated_at)`,
        [serialize(state.creds), new Date().toISOString()]
      );
    },
  };
}

function setReconnect(session: ClinicSession, delay: number) {
  if (session.logoutRequested || session.reconnectTimer) return;
  session.reconnectTimer = setTimeout(() => {
    session.reconnectTimer = undefined;
    void (async () => {
      await session.pendingCredsWrite;
      await openSocket(session);
    })();
  }, delay);
  session.reconnectTimer.unref?.();
}

async function openSocket(session: ClinicSession) {
  if (session.starting || session.socket || session.logoutRequested) return;
  session.starting = true;
  session.status = session.phoneNumber ? "reconnecting" : "starting";
  session.error = undefined;
  try {
    const { state, saveCreds } = await createClinicAuthState(session.pool);
    const socket = makeWASocket({
      auth: state,
      browser: Browsers.ubuntu("Chrome"),
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
    session.socket = socket;
    socket.ev.on("creds.update", () => {
      session.pendingCredsWrite = (session.pendingCredsWrite || Promise.resolve())
        .then(saveCreds)
        .catch((error) => console.error(`[whatsapp] Could not persist clinic session ${session.clinicId}`, error));
    });
    socket.ev.on("connection.update", ({ connection, qr, lastDisconnect }) => {
      if (qr) {
        session.qr = qr;
        session.status = "qr";
        session.phoneNumber = undefined;
      }
      if (connection === "open") {
        session.qr = undefined;
        session.status = "connected";
        session.reconnectAttempts = 0;
        session.phoneNumber = socket.user?.id?.split(":")[0]?.split("@")[0];
        session.error = undefined;
      }
      if (connection === "close") {
        session.socket = undefined;
        session.qr = undefined;
        const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
        if (statusCode === DisconnectReason.loggedOut || session.logoutRequested) {
          session.status = "disconnected";
          session.qr = undefined;
          session.phoneNumber = undefined;
          void poolDeleteAuth(session.pool).catch((error) => console.error("[whatsapp] Could not clear logged-out clinic session", error));
        } else {
          session.status = "reconnecting";
          session.error = statusCode === DisconnectReason.connectionReplaced
            ? "This WhatsApp account was linked by another session. Scan again to reconnect here."
            : undefined;
          session.reconnectAttempts = (session.reconnectAttempts || 0) + 1;
          const backoff = Math.min(30000, 1000 * 2 ** Math.min(session.reconnectAttempts - 1, 5));
          if (statusCode === DisconnectReason.restartRequired) setReconnect(session, 500);
          else setReconnect(session, backoff);
        }
      }
      if (connection === "connecting" && !session.qr) session.status = "starting";
    });
  } catch (error) {
    session.status = "error";
    session.error = error instanceof Error ? error.message : "Could not start WhatsApp connection.";
    session.socket = undefined;
  } finally {
    session.starting = false;
  }
}

async function poolDeleteAuth(pool: Pool) {
  await pool.execute("DELETE FROM clinic_whatsapp_auth");
}

function getOrStartSession(clinicId: string, pool: Pool) {
  let session = sessions.get(clinicId);
  if (!session) {
    session = { clinicId, pool, status: "starting" };
    sessions.set(clinicId, session);
  }
  if (!session.socket && !session.starting && !session.reconnectTimer) void openSocket(session);
  return session;
}

export async function getClinicWhatsAppStatus(clinicId: string, pool: Pool) {
  const session = getOrStartSession(clinicId, pool);
  return {
    status: session.status,
    connected: session.status === "connected",
    phoneNumber: session.phoneNumber || null,
    qrDataUrl: session.qr ? await QRCode.toDataURL(session.qr, { width: 260, margin: 1 }) : null,
    error: session.error || null,
  };
}

export async function disconnectClinicWhatsApp(clinicId: string, pool: Pool) {
  const session = sessions.get(clinicId);
  if (session?.reconnectTimer) clearTimeout(session.reconnectTimer);
  if (session) {
    session.logoutRequested = true;
    try { await session.socket?.logout(); } catch { /* Remove the local session even if WhatsApp is already offline. */ }
    sessions.delete(clinicId);
  }
  await poolDeleteAuth(pool);
  return { disconnected: true };
}

async function connectedSocket(clinicId: string, pool: Pool, allowStarting = true) {
  if (!allowStarting && !sessions.has(clinicId)) {
    throw new Error("WhatsApp is not connected. Sign in to this clinic and scan its QR from the top bar.");
  }
  const session = getOrStartSession(clinicId, pool);
  for (let attempt = 0; attempt < 40; attempt++) {
    if (session.status === "connected" && session.socket) return session.socket;
    if (session.status === "qr") throw new Error("WhatsApp is not linked. Scan the QR code from the top bar first.");
    if (session.status === "error") throw new Error(session.error || "WhatsApp could not connect.");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("WhatsApp is not connected. Open the WhatsApp QR from the top bar and scan it.");
}

function toWhatsAppJid(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (!/^\d{8,15}$/.test(digits)) throw new Error("Patient phone number must include a valid country code.");
  return `${digits}@s.whatsapp.net`;
}

export async function sendAppointmentWhatsAppConfirmation(input: {
  clinicId: string;
  pool: Pool;
  clinicName: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  date: string;
  time: string;
  location?: string;
  allowStarting?: boolean;
}) {
  const socket = await connectedSocket(input.clinicId, input.pool, input.allowStarting);
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(`${input.date}T12:00:00`));
  await socket.sendMessage(toWhatsAppJid(input.patientPhone), {
    text: `Hello ${input.patientName}, your appointment at ${input.clinicName} is confirmed.\n\nDate: ${date}\nTime: ${input.time}${input.doctorName ? `\nDoctor: ${input.doctorName}` : ""}${input.location ? `\nLocation: ${input.location}` : ""}\n\nPlease contact the clinic if you need to make a change.`,
  });
}

export async function sendBookingFormWhatsApp(input: {
  clinicId: string;
  pool: Pool;
  clinicName: string;
  phone: string;
  formUrl: string;
}) {
  const socket = await connectedSocket(input.clinicId, input.pool, false);
  const image = await QRCode.toBuffer(input.formUrl, { width: 720, margin: 2, type: "png" });
  await socket.sendMessage(toWhatsAppJid(input.phone), {
    image,
    mimetype: "image/png",
    caption: `${input.clinicName} online appointment form\n\nScan this QR code or open the booking form: ${input.formUrl}`,
  });
}

export async function sendPrescriptionWhatsApp(input: {
  clinicId: string;
  pool: Pool;
  patientName: string;
  patientPhone: string;
  prescriptionPdfBase64: string;
  prescriptionDate: string;
}) {
  const socket = await connectedSocket(input.clinicId, input.pool);
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(`${input.prescriptionDate}T12:00:00`));
  await socket.sendMessage(toWhatsAppJid(input.patientPhone), {
    document: Buffer.from(input.prescriptionPdfBase64, "base64"),
    mimetype: "application/pdf",
    fileName: `Prescription-${date.replace(/\s+/g, "-")}.pdf`,
    caption: `Hello ${input.patientName}, your prescription from ${date} is attached.`,
  });
}
