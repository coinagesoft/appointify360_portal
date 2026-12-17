import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { ClinicDataValidationError, dateOnly, nowIso, parseJson, text } from "./shared";
import type { AvailabilityOverride, ClinicDoctorProfile, ClinicSettingsData } from "./shared";
import { normalizeBookingForm, type BookingFormDefinition } from "@/lib/booking-form";

const DEFAULT_SETTINGS: ClinicSettingsData = {
  slotDuration: 45,
  bufferTime: 0,
  sessions: [
    { start: "09:30", end: "13:00", location: "Akurdi Clinic" },
    { start: "18:30", end: "20:00", location: "Akurdi Clinic" },
  ],
  weekly: [
    { closed: true, sessions: [] },
    { closed: false, sessions: [{ start: "09:30", end: "13:00", location: "Akurdi Clinic" }, { start: "18:30", end: "20:00", location: "Akurdi Clinic" }] },
    { closed: false, sessions: [{ start: "09:30", end: "13:00", location: "Akurdi Clinic" }, { start: "17:00", end: "20:00", location: "Akurdi Clinic" }] },
    { closed: false, sessions: [{ start: "16:00", end: "20:00", location: "Akurdi Clinic" }] },
    { closed: false, sessions: [{ start: "09:30", end: "13:00", location: "Akurdi Clinic" }, { start: "17:00", end: "20:00", location: "Akurdi Clinic" }] },
    { closed: false, sessions: [{ start: "16:00", end: "20:00", location: "Akurdi Clinic" }] },
    { closed: false, sessions: [{ start: "09:30", end: "18:00", location: "Akurdi Clinic" }] },
  ],
  locations: ["Akurdi Clinic"],
};

export async function getClinicSettings(
  pool: Pool,
  doctorSlug?: string
): Promise<ClinicSettingsData> {
  let rows: RowDataPacket[] = [];
  if (doctorSlug) {
    const [doctorRows] = await pool.execute<RowDataPacket[]>(
        `SELECT slot_duration, buffer_time, sessions, weekly, locations
         FROM doctor_clinic_settings WHERE doctor_slug = ? LIMIT 1`,
        [doctorSlug]
      );
    rows = doctorRows;
  }
  if (rows.length === 0) {
    [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT slot_duration, buffer_time, sessions, weekly, locations
     FROM clinic_settings WHERE id = 1 LIMIT 1`
    );
  }
  const row = rows[0];
  if (!row) return DEFAULT_SETTINGS;
  return {
    slotDuration: Number(row?.slot_duration) || 45,
    bufferTime: Number(row?.buffer_time) || 0,
    sessions: parseJson(row.sessions, DEFAULT_SETTINGS.sessions),
    weekly: parseJson(row.weekly, DEFAULT_SETTINGS.weekly),
    locations: parseJson(row.locations, DEFAULT_SETTINGS.locations),
  };
}

export async function saveClinicSettings(
  pool: Pool,
  input: ClinicSettingsData,
  doctorSlug?: string
) {
  if (
    !Number.isInteger(input.slotDuration) ||
    input.slotDuration < 5 ||
    input.slotDuration > 240 ||
    !Number.isInteger(input.bufferTime) ||
    input.bufferTime < 0 ||
    input.bufferTime > 120 ||
    !Array.isArray(input.weekly) ||
    input.weekly.length !== 7 ||
    !Array.isArray(input.locations) ||
    input.locations.length === 0 ||
    input.locations.length > 12
  ) {
    throw new ClinicDataValidationError("Clinic schedule settings are invalid.");
  }
  const settings: ClinicSettingsData = {
    slotDuration: input.slotDuration,
    bufferTime: input.bufferTime,
    sessions: Array.isArray(input.sessions) ? input.sessions : [],
    weekly: input.weekly.map((day, index) => {
      if (typeof day.closed !== "boolean" || !Array.isArray(day.sessions) || day.sessions.length > 6) {
        throw new ClinicDataValidationError(`The schedule for day ${index + 1} is invalid.`);
      }
      const sessions = day.sessions.map((session) => {
        const start = text(session.start, 5);
        const end = text(session.end, 5);
        const location = text(session.location, 120);
        if (
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) ||
          end <= start ||
          ((Number(end.slice(0, 2)) * 60 + Number(end.slice(3))) -
            (Number(start.slice(0, 2)) * 60 + Number(start.slice(3)))) < input.slotDuration
        ) {
          throw new ClinicDataValidationError(`A working session on day ${index + 1} has invalid times.`);
        }
        if (location && !input.locations.some((candidate) => text(candidate, 120).toLowerCase() === location.toLowerCase())) {
          throw new ClinicDataValidationError(`A working session on day ${index + 1} uses an unknown location.`);
        }
        return { start, end, location: location || text(input.locations[0], 120) };
      });
      sessions.sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < sessions.length; i++) {
        if (sessions[i].start < sessions[i - 1].end) {
          throw new ClinicDataValidationError(`Working sessions on day ${index + 1} cannot overlap.`);
        }
      }
      return { closed: day.closed || sessions.length === 0, sessions };
    }),
    locations: input.locations.map((location) => text(location, 120)).filter(Boolean),
  };
  const parameters = [
    settings.slotDuration,
    settings.bufferTime,
    JSON.stringify(settings.sessions),
    JSON.stringify(settings.weekly),
    JSON.stringify(settings.locations),
    nowIso(),
  ];
  if (doctorSlug) {
    await pool.execute(
      `INSERT INTO doctor_clinic_settings
       (doctor_slug, slot_duration, buffer_time, sessions, weekly, locations, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE slot_duration = VALUES(slot_duration),
        buffer_time = VALUES(buffer_time), sessions = VALUES(sessions),
        weekly = VALUES(weekly), locations = VALUES(locations), updated_at = VALUES(updated_at)`,
      [doctorSlug, ...parameters]
    );
  } else {
    await pool.execute(
      `INSERT INTO clinic_settings (id, slot_duration, buffer_time, sessions, weekly, locations, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE slot_duration = VALUES(slot_duration), buffer_time = VALUES(buffer_time),
        sessions = VALUES(sessions), weekly = VALUES(weekly), locations = VALUES(locations),
        updated_at = VALUES(updated_at)`,
      parameters
    );
  }
  return settings;
}

export async function getClinicBookingForm(pool: Pool): Promise<BookingFormDefinition> {
  const [rows] = await pool.execute<RowDataPacket[]>("SELECT booking_form FROM clinic_settings WHERE id = 1 LIMIT 1");
  const raw = rows[0]?.booking_form;
  if (typeof raw !== "string" || !raw) return normalizeBookingForm(null);
  try { return normalizeBookingForm(JSON.parse(raw)); }
  catch { return normalizeBookingForm(null); }
}

export async function saveClinicBookingForm(pool: Pool, input: unknown): Promise<BookingFormDefinition> {
  const form = normalizeBookingForm(input);
  await pool.execute(
    `INSERT INTO clinic_settings (id, slot_duration, buffer_time, sessions, weekly, locations, booking_form, updated_at)
     VALUES (1, 45, 0, NULL, NULL, NULL, ?, ?)
     ON DUPLICATE KEY UPDATE booking_form = VALUES(booking_form), updated_at = VALUES(updated_at)`,
    [JSON.stringify(form), nowIso()]
  );
  return form;
}

export async function listAvailabilityOverrides(pool: Pool, doctorSlug?: string) {
  const doctorFilter = doctorSlug
    ? "WHERE (doctor_slug IS NULL OR BINARY doctor_slug = BINARY '' OR BINARY doctor_slug = BINARY ?)"
    : "";
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, override_date, reason, override_type, blocked_slots, doctor_slug
     FROM doctor_availability
     ${doctorFilter}
     ORDER BY override_date ASC`,
    doctorSlug ? [doctorSlug] : []
  );
  return rows.map((row) => ({
    id: String(row.id),
    date: dateOnly(row.override_date),
    reason: String(row.reason || ""),
    type: row.override_type === "specific_slots" ? "specific_slots" as const : "full_day" as const,
    blockedSlots: parseJson(row.blocked_slots, []),
    doctorSlug: row.doctor_slug || undefined,
  }));
}

export async function saveAvailabilityOverride(
  pool: Pool,
  input: Record<string, unknown>
) {
  const id = text(input.id, 64) || `AV-${randomUUID()}`;
  const date = text(input.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ClinicDataValidationError("A valid availability override date is required.");
  }
  const type = input.type === "specific_slots" ? "specific_slots" : "full_day";
  const blockedSlots = Array.isArray(input.blockedSlots)
    ? input.blockedSlots.map((slot) => text(slot, 8)).filter(Boolean)
    : [];
  if (type === "specific_slots" && blockedSlots.length === 0) {
    throw new ClinicDataValidationError("Select at least one time slot to block.");
  }
  await pool.execute(
    `INSERT INTO doctor_availability (
       id, override_date, override_type, blocked_slots, reason, doctor_slug, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE doctor_slug = VALUES(doctor_slug), override_date = VALUES(override_date),
         reason = VALUES(reason), override_type = VALUES(override_type), blocked_slots = VALUES(blocked_slots)`,
    [
      id,
      text(input.doctorSlug, 64) || null,
      date,
      text(input.reason, 255) || "Doctor Unavailable",
      type,
      JSON.stringify(blockedSlots),
      nowIso(),
    ]
  );
  return {
    id,
    date,
    reason: text(input.reason, 255) || "Doctor Unavailable",
    type,
    blockedSlots,
    doctorSlug: text(input.doctorSlug, 64) || undefined,
  } satisfies AvailabilityOverride;
}

export async function deleteAvailabilityOverride(pool: Pool, id: string) {
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM doctor_availability WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
