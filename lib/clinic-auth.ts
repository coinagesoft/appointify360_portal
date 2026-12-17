import "server-only";

import { createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { createPool, type Pool, type RowDataPacket } from "mysql2/promise";
import { cookies } from "next/headers";
import {
  clientIdFromManagedClinicSessionId,
  getManagedClientDatabaseById,
  getManagedClientsWithDatabaseCredentials,
  managedClinicSessionId,
} from "@/lib/super-admin-db";
import { isClientSubscriptionAccessible } from "@/lib/clinic-plan-access";

export type ClinicId = string;
export type AdminRole = "admin" | "doctor" | "receptionist" | "pharmacist";

const SESSION_COOKIE = "appointify_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60;
const VALID_ROLES = new Set<AdminRole>(["admin", "doctor", "receptionist", "pharmacist"]);
const DUMMY_SALT = Buffer.alloc(16, 0x2a);
const DUMMY_HASH = Buffer.alloc(64);

interface ClinicConfig {
  id: ClinicId;
  name: string;
  envPrefix: string;
}

const DEFAULT_CLINICS: ClinicConfig[] = [
  { id: "gastroworld", name: "Gastro World Clinic", envPrefix: "GASTRO" },
  { id: "happy-morning", name: "Happy Morning Piles Clinic", envPrefix: "HAPPY_MORNING" },
];

declare global {
  var __appointifyClinicPools: Partial<Record<ClinicId, Pool>> | undefined;
  var __appointifyManagedClinicPools: Partial<Record<ClinicId, Pool>> | undefined;
}

interface AdminUserRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: string;
  doctor_slug: string | null;
  active: number;
}

export interface AuthenticatedClinicUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  clinic: ClinicId;
  doctorSlug?: string;
}

export interface ClinicSession extends AuthenticatedClinicUser {
  expiresAt: number;
}

export class ClinicAuthConfigurationError extends Error {}
export class ClinicUnauthenticatedError extends Error {}

let clinicRegistry: Map<ClinicId, ClinicConfig> | undefined;

function getClinicRegistry() {
  if (clinicRegistry) return clinicRegistry;

  const configuredClinics = process.env.CLINICS_CONFIG_JSON?.trim();
  let entries: unknown = DEFAULT_CLINICS;
  if (configuredClinics) {
    try {
      entries = JSON.parse(configuredClinics);
    } catch {
      throw new ClinicAuthConfigurationError("CLINICS_CONFIG_JSON must contain valid JSON.");
    }
  }

  if (!Array.isArray(entries) || entries.length === 0) {
    throw new ClinicAuthConfigurationError("CLINICS_CONFIG_JSON must define at least one clinic.");
  }

  const registry = new Map<ClinicId, ClinicConfig>();
  const prefixes = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new ClinicAuthConfigurationError(
        "Each CLINICS_CONFIG_JSON entry must define id, name, and envPrefix."
      );
    }
    const config = entry as Record<string, unknown>;
    const id = typeof config.id === "string" ? config.id.trim() : "";
    const name = typeof config.name === "string" ? config.name.trim() : "";
    const envPrefix = typeof config.envPrefix === "string" ? config.envPrefix.trim() : "";
    if (
      !/^[a-z0-9][a-z0-9-]{0,62}$/.test(id) ||
      !name ||
      !/^[A-Z][A-Z0-9_]*$/.test(envPrefix) ||
      registry.has(id) ||
      prefixes.has(envPrefix)
    ) {
      throw new ClinicAuthConfigurationError(
        "Clinic ids and database prefixes must be valid and unique, and every clinic needs a name."
      );
    }
    registry.set(id, { id, name, envPrefix });
    prefixes.add(envPrefix);
  }

  clinicRegistry = registry;
  return registry;
}

export function getConfiguredClinicDatabaseIdentity(clinic: ClinicId) {
  const config = getClinicRegistry().get(clinic);
  if (!config) return null;
  const host = process.env[`${config.envPrefix}_DB_HOST`]?.trim();
  const database = process.env[`${config.envPrefix}_DB_NAME`]?.trim();
  if (!host || !database) return null;
  return {
    host: host.toLowerCase(),
    port: Number(process.env[`${config.envPrefix}_DB_PORT`]?.trim() || "3306"),
    database: database.toLowerCase(),
  };
}

function getPool(clinic: ClinicId): Pool {
  const config = getClinicRegistry().get(clinic);
  if (!config) {
    throw new ClinicAuthConfigurationError(`Clinic "${clinic}" is not configured.`);
  }

  globalThis.__appointifyClinicPools ??= {};
  const cachedPool = globalThis.__appointifyClinicPools[clinic];
  if (cachedPool) return cachedPool;

  const { envPrefix } = config;
  const host = process.env[`${envPrefix}_DB_HOST`]?.trim();
  const portValue = process.env[`${envPrefix}_DB_PORT`]?.trim() || "3306";
  const user = process.env[`${envPrefix}_DB_USER`]?.trim();
  const password = process.env[`${envPrefix}_DB_PASSWORD`];
  const database = process.env[`${envPrefix}_DB_NAME`]?.trim();
  const missing = [
    !host && `${envPrefix}_DB_HOST`,
    !user && `${envPrefix}_DB_USER`,
    !password && `${envPrefix}_DB_PASSWORD`,
    !database && `${envPrefix}_DB_NAME`,
  ].filter((value): value is string => Boolean(value));

  if (missing.length > 0) {
    throw new ClinicAuthConfigurationError(
      `Missing database settings: ${missing.join(", ")}`
    );
  }

  const port = Number(portValue);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ClinicAuthConfigurationError(`${envPrefix}_DB_PORT must be a valid port.`);
  }

  const pool = createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 5,
    connectTimeout: 5000,
    charset: "utf8mb4",
  });
  globalThis.__appointifyClinicPools[clinic] = pool;
  return pool;
}

export function createConfiguredClinicPoolForPublicBooking(clinic: ClinicId): Pool | null {
  const config = getClinicRegistry().get(clinic);
  if (!config) return null;
  const host = process.env[`${config.envPrefix}_DB_HOST`]?.trim();
  const portValue = process.env[`${config.envPrefix}_DB_PORT`]?.trim() || "3306";
  const user = process.env[`${config.envPrefix}_DB_USER`]?.trim();
  const password = process.env[`${config.envPrefix}_DB_PASSWORD`];
  const database = process.env[`${config.envPrefix}_DB_NAME`]?.trim();
  const missing = [
    !host && `${config.envPrefix}_DB_HOST`,
    !user && `${config.envPrefix}_DB_USER`,
    !password && `${config.envPrefix}_DB_PASSWORD`,
    !database && `${config.envPrefix}_DB_NAME`,
  ].filter((value): value is string => Boolean(value));
  if (missing.length) throw new ClinicAuthConfigurationError(`Missing database settings: ${missing.join(", ")}`);
  const port = Number(portValue);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new ClinicAuthConfigurationError(`${config.envPrefix}_DB_PORT must be a valid port.`);
  return createPool({ host, port, user, password, database, waitForConnections: true, connectionLimit: 2, connectTimeout: 7000, charset: "utf8mb4" });
}

function getManagedPool(clinic: ClinicId, connection: NonNullable<Awaited<ReturnType<typeof getManagedClientDatabaseById>>>): Pool {
  globalThis.__appointifyManagedClinicPools ??= {};
  const cachedPool = globalThis.__appointifyManagedClinicPools[clinic];
  if (cachedPool) return cachedPool;
  const pool = createPool({
    host: connection.dbHost,
    port: connection.dbPort,
    user: connection.dbUsername,
    password: connection.dbPassword,
    database: connection.dbName,
    waitForConnections: true,
    connectionLimit: 5,
    connectTimeout: 7000,
    charset: "utf8mb4",
  });
  globalThis.__appointifyManagedClinicPools[clinic] = pool;
  return pool;
}

export async function getManagedClinicPoolByClientId(clientId: string) {
  const connection = await getManagedClientDatabaseById(clientId);
  if (!connection || !isClientSubscriptionAccessible(connection.client)) return null;
  const clinic = managedClinicSessionId(connection.client.id);
  return { clinic, pool: getManagedPool(clinic, connection) };
}

async function derivePassword(password: string, salt: Buffer, keyLength: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, keyLength, (error, key) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(key);
    });
  });
}

async function verifyPassword(password: string, storedHash: string | undefined) {
  const [scheme, saltHex, hashHex] = String(storedHash || "").split("$");
  const validFormat =
    scheme === "scrypt" &&
    /^[\da-f]{32}$/i.test(saltHex || "") &&
    /^[\da-f]{128}$/i.test(hashHex || "");
  const salt = validFormat ? Buffer.from(saltHex, "hex") : DUMMY_SALT;
  const expected = validFormat ? Buffer.from(hashHex, "hex") : DUMMY_HASH;
  const actual = await derivePassword(password, salt, expected.length);
  return validFormat && timingSafeEqual(actual, expected);
}

export async function ensureAdminUsersTable(pool: Pick<Pool, "execute">) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id VARCHAR(64) PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL,
      title VARCHAR(255) NOT NULL DEFAULT '',
      doctor_slug VARCHAR(64) NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function hashClinicPassword(password: string): Promise<string> {
  if (!password || password.length > 1024) throw new Error("Clinic admin password is invalid.");
  const salt = randomBytes(16);
  const hash = await derivePassword(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function configuredClinicIdForClient(clinicName: string, subdomain = ""): ClinicId | null {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const clinicKey = normalize(clinicName);
  const subdomainKey = normalize(subdomain);
  for (const config of getClinicRegistry().values()) {
    if (normalize(config.name) === clinicKey || normalize(config.id) === subdomainKey || normalize(config.name) === subdomainKey) return config.id;
  }
  return null;
}

export async function createConfiguredClinicUser(input: {
  clinic: ClinicId; name: string; email: string; password: string; role: string; title?: string;
}) {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const roleValue = input.role.trim().toLowerCase();
  if (!VALID_ROLES.has(roleValue as AdminRole)) throw new Error("Choose a valid user role.");
  const role = roleValue as AdminRole;
  const title = (input.title || "").trim().slice(0, 255);
  if (!name || name.length > 255) throw new Error("Enter a name up to 255 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) throw new Error("Enter a valid email address.");
  if (input.password.length < 8 || input.password.length > 1024) throw new Error("Password must contain at least 8 characters.");
  const id = randomUUID();
  const doctorSlug = role === "doctor"
    ? `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "doctor"}-${id.slice(0, 8)}`
    : null;
  const now = new Date().toISOString();
  const pool = getPool(input.clinic);
  await ensureAdminUsersTable(pool);
  try {
    await pool.execute(
      "INSERT INTO admin_users (id, email, password_hash, name, role, title, doctor_slug, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)",
      [id, email, await hashClinicPassword(input.password), name, role, title, doctorSlug, now, now]
    );
  } catch (error) {
    if ((error as { code?: string })?.code === "ER_DUP_ENTRY") throw new Error("That email already belongs to a user in this clinic.");
    throw error;
  }
  return { id, email, name, role, title, doctorSlug: doctorSlug || undefined, active: true, createdAt: now };
}

export async function clinicAdminEmailExistsInConfiguredClinics(email: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const results = await Promise.allSettled([...getClinicRegistry().keys()].map(async (clinic) => {
    const pool = getPool(clinic);
    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        "SELECT id FROM admin_users WHERE email = ? LIMIT 1",
        [normalizedEmail]
      );
      return rows.length > 0;
    } catch (error) {
      if ((error as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw error;
      await ensureAdminUsersTable(pool);
      const [rows] = await pool.execute<RowDataPacket[]>(
        "SELECT id FROM admin_users WHERE email = ? LIMIT 1",
        [normalizedEmail]
      );
      return rows.length > 0;
    }
  }));
  if (results.some((result) => result.status === "fulfilled" && result.value)) return true;
  return false;
}

async function authenticateInClinic(clinic: ClinicId, email: string, password: string) {
  const pool = getPool(clinic);
  let rows: AdminUserRow[];
  try {
    [rows] = await pool.execute<AdminUserRow[]>(
      `SELECT id, email, password_hash, name, role, doctor_slug, active
       FROM admin_users WHERE email = ? LIMIT 1`,
      [email]
    );
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "ER_NO_SUCH_TABLE") {
      await ensureAdminUsersTable(pool);
      [rows] = await pool.execute<AdminUserRow[]>(
        `SELECT id, email, password_hash, name, role, doctor_slug, active
         FROM admin_users WHERE email = ? LIMIT 1`,
        [email]
      );
    } else {
      throw error;
    }
  }
  const row = rows[0];
  const passwordMatches = await verifyPassword(password, row?.password_hash);
  const active = row?.active === 1;
  const role = row?.role as AdminRole;

  return {
    accountExists: Boolean(row),
    user:
      row && active && passwordMatches && VALID_ROLES.has(role)
        ? {
            id: row.id,
            email: row.email,
            name: row.name,
            role,
            clinic,
            doctorSlug: row.doctor_slug || undefined,
          }
        : null,
  };
}

async function authenticateInManagedClinic(
  managed: NonNullable<Awaited<ReturnType<typeof getManagedClientDatabaseById>>>,
  email: string,
  password: string
) {
  if (!isClientSubscriptionAccessible(managed.client)) {
    return { accountExists: false, user: null };
  }
  const clinic = managedClinicSessionId(managed.client.id);
  const pool = getManagedPool(clinic, managed);
  let rows: AdminUserRow[];
  try {
    [rows] = await pool.execute<AdminUserRow[]>(
      `SELECT id, email, password_hash, name, role, doctor_slug, active
       FROM admin_users WHERE email = ? LIMIT 1`,
      [email]
    );
  } catch (error) {
    if ((error as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw error;
    await ensureAdminUsersTable(pool);
    [rows] = await pool.execute<AdminUserRow[]>(
      `SELECT id, email, password_hash, name, role, doctor_slug, active
       FROM admin_users WHERE email = ? LIMIT 1`,
      [email]
    );
  }
  const row = rows[0];
  const passwordMatches = await verifyPassword(password, row?.password_hash);
  const role = row?.role as AdminRole;
  return {
    accountExists: Boolean(row),
    user: row && row.active === 1 && passwordMatches && VALID_ROLES.has(role)
      ? { id: row.id, email: row.email, name: row.name, role, clinic, doctorSlug: row.doctor_slug || undefined }
      : null,
  };
}

export async function authenticateClinicUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const clinicKeys = [...getClinicRegistry().keys()];
  const settled = await Promise.allSettled(
    clinicKeys.map((clinic) => authenticateInClinic(clinic, normalizedEmail, password))
  );

  const checks = settled
    .filter(
      (
        result
      ): result is PromiseFulfilledResult<Awaited<ReturnType<typeof authenticateInClinic>>> =>
        result.status === "fulfilled"
    )
    .map((result) => result.value);

  let managedChecks: Awaited<ReturnType<typeof authenticateInManagedClinic>>[] = [];
  try {
    const configuredDatabaseKeys = new Set([...getClinicRegistry().values()].flatMap((config) => {
      const host = process.env[`${config.envPrefix}_DB_HOST`]?.trim().toLowerCase();
      const port = process.env[`${config.envPrefix}_DB_PORT`]?.trim() || "3306";
      const database = process.env[`${config.envPrefix}_DB_NAME`]?.trim().toLowerCase();
      return host && database ? [`${host}:${port}/${database}`] : [];
    }));
    const managedClients = (await getManagedClientsWithDatabaseCredentials()).filter((managed) =>
      !configuredDatabaseKeys.has(`${managed.dbHost.trim().toLowerCase()}:${managed.dbPort}/${managed.dbName.trim().toLowerCase()}`)
    );
    const managedSettled = await Promise.allSettled(
      managedClients.map((managed) => authenticateInManagedClinic(managed, normalizedEmail, password))
    );
    managedChecks = managedSettled.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    managedSettled.forEach((result) => {
      if (result.status === "rejected") {
        const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
        console.error("[clinic-auth] managed clinic DB error:", msg);
      }
    });
  } catch (error) {
    console.error("[clinic-auth] managed clinic registry error:", error instanceof Error ? error.message : "Unknown error");
  }

  settled.forEach((result, index) => {
    if (result.status === "rejected") {
      const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.error(`[clinic-auth] "${clinicKeys[index]}" DB error:`, msg);
    }
  });

  if (checks.length === 0 && managedChecks.length === 0) {
    const firstRejected = settled.find(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    throw firstRejected?.reason ?? new Error("All clinic databases are unreachable.");
  }

  const allChecks = [...checks, ...managedChecks];
  const matches = allChecks.flatMap((check) => (check.user ? [check.user] : []));

  if (matches.length === 0) return { kind: "invalid" as const };
  if (allChecks.filter((check) => check.accountExists).length > 1) {
    return { kind: "ambiguous" as const };
  }
  return { kind: "authenticated" as const, user: matches[0] };
}

function getSessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new ClinicAuthConfigurationError(
      "AUTH_SESSION_SECRET must contain at least 32 characters."
    );
  }
  return secret;
}

export function createClinicSession(user: AuthenticatedClinicUser) {
  const session: ClinicSession = {
    ...user,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(session)).toString("base64url");
  const signature = createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && VALID_ROLES.has(value as AdminRole);
}

export function verifyClinicSession(token: string | undefined): ClinicSession | null {
  if (!token || token.length > 4096) return null;
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) return null;

  const expectedSignature = createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest();
  const providedSignature = Buffer.from(suppliedSignature, "base64url");
  if (
    providedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(providedSignature, expectedSignature)
  ) {
    return null;
  }

  const clinics = getClinicRegistry();
  try {
    const parsed: unknown = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const session = parsed as Partial<ClinicSession>;
    if (
      typeof session.id !== "string" ||
      typeof session.email !== "string" ||
      typeof session.name !== "string" ||
      !isAdminRole(session.role) ||
      typeof session.clinic !== "string" ||
      (!clinics.has(session.clinic) && !clientIdFromManagedClinicSessionId(session.clinic)) ||
      (session.doctorSlug !== undefined && typeof session.doctorSlug !== "string") ||
      typeof session.expiresAt !== "number" ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return session as ClinicSession;
  } catch {
    return null;
  }
}

export async function requireClinicDatabase() {
  const cookieStore = await cookies();
  const session = verifyClinicSession(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) throw new ClinicUnauthenticatedError("A valid clinic session is required.");
  const managedClientId = clientIdFromManagedClinicSessionId(session.clinic);
  if (!managedClientId) return { session, pool: getPool(session.clinic) };
  const managed = await getManagedClientDatabaseById(managedClientId);
  if (!managed || !isClientSubscriptionAccessible(managed.client)) {
    throw new ClinicUnauthenticatedError("This clinic account is not active.");
  }
  return { session, pool: getManagedPool(session.clinic, managed) };
}

export async function getClinicName(clinic: ClinicId) {
  const config = getClinicRegistry().get(clinic);
  if (config) return config.name;
  const managedClientId = clientIdFromManagedClinicSessionId(clinic);
  if (managedClientId) {
    const managed = await getManagedClientDatabaseById(managedClientId);
    if (managed) return managed.client.clinicName;
  }
  throw new ClinicAuthConfigurationError(`Clinic "${clinic}" is not configured.`);
}

export const clinicSessionCookie = SESSION_COOKIE;
export const clinicSessionTtlSeconds = SESSION_TTL_SECONDS;
