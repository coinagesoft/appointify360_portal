import "server-only";

import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  ClinicAuthConfigurationError,
  ClinicUnauthenticatedError,
  requireClinicDatabase,
  type ClinicId,
} from "@/lib/clinic-auth";
import type {
  Appointment,
  MedicineInventoryItem,
  PathologySample,
  PatientRecord,
  PrescriptionLetterhead,
  PrescriptionRecord,
  RevenueSummary,
} from "@/components/admin/types";

export interface ClinicSettingsData {
  slotDuration: number;
  bufferTime: number;
  sessions: { start: string; end: string; location?: string }[];
  weekly: {
    closed: boolean;
    sessions: { start: string; end: string; location?: string }[];
  }[];
  locations: string[];
}

export interface AvailabilityOverride {
  id: string;
  date: string;
  reason: string;
  type: "full_day" | "specific_slots";
  blockedSlots: string[];
  doctorSlug?: string;
}

export interface ClinicDoctorProfile {
  id: string;
  name: string;
  slug: string;
}

export class ClinicDataValidationError extends Error {}
export class ClinicDataNotFoundError extends Error {}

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

declare global {
  var __appointifyClinicDataSchemasV2: Partial<Record<ClinicId, Promise<void>>> | undefined;
}

interface AppointmentRow extends RowDataPacket {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  age: number;
  reason: string;
  appointment_date: string;
  appointment_time: string;
  message: string | null;
  meet_link: string | null;
  status: string;
  payment_status: string;
  amount: number | string;
  payment_method: string | null;
  notes: string | null;
  consultation_type: string | null;
  location: string | null;
  doctor_slug: string | null;
  doctor_name: string | null;
  visit_type: string | null;
  created_at: string;
}

interface PatientRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  age: number;
  total_bookings: number;
  total_paid: number | string;
  last_visit_date: string | null;
  outstanding_balance: number | string;
  next_follow_up_date: string | null;
  gender: string | null;
  blood_group: string | null;
  address: string | null;
  vitals_history: string | null;
  medical_history: string | null;
  visit_notes: string | null;
}

function nowIso() {
  return new Date().toISOString();
}

function text(value: unknown, maxLength = 1000) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function dateOnly(value: unknown) {
  return String(value || "").slice(0, 10);
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  const parsed: unknown = JSON.parse(value);
  return parsed as T;
}

function emptyMedicalHistory(): PatientRecord["medicalHistory"] {
  return {
    allergies: [],
    chronicConditions: [],
    pastSurgeries: [],
    familyHistory: [],
    lifestyleHabits: [],
    currentMedications: [],
    bloodGroup: "",
  };
}

function mapAppointment(row: AppointmentRow): Appointment {
  const isOffline =
    row.consultation_type === "offline" ||
    (!row.meet_link && row.payment_method === "Cash");

  return {
    id: row.id,
    date: dateOnly(row.appointment_date),
    time: String(row.appointment_time || "").slice(0, 5),
    patientName: row.full_name,
    patientPhone: row.phone,
    patientEmail: row.email,
    patientAge: Number(row.age) || 0,
    doctorName: row.doctor_name || "Unassigned",
    doctorSlug: row.doctor_slug || "",
    visitType: row.visit_type === "follow_up" ? "Follow-up" : "First Visit",
    consultationMode: isOffline ? "In-Clinic (Offline)" : "Online Video (Google Meet)",
    meetLink: row.meet_link || undefined,
    status: row.status === "no-show" ? "no-show" : row.status as Appointment["status"],
    paymentStatus: row.payment_status as Appointment["paymentStatus"],
    paymentMethod: (row.payment_method || undefined) as Appointment["paymentMethod"],
    fee: Number(row.amount) || 0,
    notes: row.notes || row.message || "",
    reason: row.reason || "",
    location: row.location || undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapPatient(row: PatientRow): PatientRecord {
  const gender =
    row.gender === "Male" || row.gender === "Female" || row.gender === "Other"
      ? row.gender
      : "Not recorded";
  const medicalHistory = parseJson(
    row.medical_history,
    emptyMedicalHistory()
  ) as PatientRecord["medicalHistory"];
  return {
    id: String(row.id),
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    age: Number(row.age) || 0,
    gender,
    bloodGroup: row.blood_group || "",
    address: row.address || "",
    lastVisitDate: dateOnly(row.last_visit_date),
    totalVisits: Number(row.total_bookings) || 0,
    outstandingBalance: Number(row.outstanding_balance) || 0,
    nextFollowUpDate: dateOnly(row.next_follow_up_date) || undefined,
    vitalsHistory: parseJson(row.vitals_history, []),
    medicalHistory: {
      ...emptyMedicalHistory(),
      ...medicalHistory,
      bloodGroup: row.blood_group || medicalHistory.bloodGroup || "",
    },
    visitNotes: parseJson(row.visit_notes, []),
  };
}

function mapPathologySample(row: { id: string; sample_json: string }): PathologySample {
  return JSON.parse(row.sample_json) as PathologySample;
}

async function ensureColumn(
  pool: Pool,
  table: string,
  column: string,
  definition: string
) {
  const [columns] = await pool.query<RowDataPacket[]>(
    `SHOW COLUMNS FROM \`${table}\` LIKE ?`,
    [column]
  );
  if (columns.length === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function initializeSchema(pool: Pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS appointments (
      id VARCHAR(64) PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      email VARCHAR(255) NOT NULL,
      age INT NOT NULL DEFAULT 0,
      reason TEXT NOT NULL,
      appointment_date VARCHAR(16) NOT NULL,
      appointment_time VARCHAR(16) NOT NULL,
      message TEXT NULL,
      meet_link TEXT NULL,
      google_event_id VARCHAR(255) NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'confirmed',
      payment_status VARCHAR(32) NOT NULL DEFAULT 'paid',
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(32) NOT NULL DEFAULT 'Razorpay',
      payment_id VARCHAR(255) NULL,
      paid_at VARCHAR(64) NULL,
      notes TEXT NULL,
      consultation_type VARCHAR(32) NULL,
      location VARCHAR(255) NULL,
      doctor_slug VARCHAR(64) NULL,
      doctor_name VARCHAR(255) NULL,
      visit_type VARCHAR(20) NULL,
      created_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS patients (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      age INT NOT NULL DEFAULT 0,
      total_bookings INT NOT NULL DEFAULT 0,
      total_paid DECIMAL(10,2) NOT NULL DEFAULT 0,
      last_visit_date VARCHAR(16) NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      payment_id VARCHAR(128) NOT NULL UNIQUE,
      appointment_id VARCHAR(64) NOT NULL,
      patient_name VARCHAR(255) NOT NULL,
      patient_email VARCHAR(255) NOT NULL,
      patient_phone VARCHAR(32) NOT NULL,
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(64) NOT NULL DEFAULT 'Razorpay',
      payment_status VARCHAR(32) NOT NULL DEFAULT 'paid',
      paid_at VARCHAR(64) NOT NULL,
      INDEX idx_payment_appt (appointment_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS medicines (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      potency VARCHAR(255) DEFAULT '',
      form VARCHAR(100) DEFAULT 'Dilution',
      category VARCHAR(150) DEFAULT '',
      notes TEXT,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL,
      INDEX idx_med_name (name),
      INDEX idx_med_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS medicine_categories (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(150) NOT NULL UNIQUE,
      description TEXT,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id VARCHAR(64) PRIMARY KEY,
      appointment_id VARCHAR(64) NOT NULL UNIQUE,
      patient_name VARCHAR(255) NOT NULL,
      patient_email VARCHAR(255) NOT NULL,
      patient_phone VARCHAR(32) NOT NULL,
      patient_age INT NOT NULL DEFAULT 0,
      prescription_date VARCHAR(16) NOT NULL,
      diagnosis TEXT,
      medicines LONGTEXT,
      advice TEXT,
      follow_up VARCHAR(255),
      follow_up_date VARCHAR(16) NULL,
      follow_up_instructions TEXT NULL,
      letterhead_json LONGTEXT NULL,
      template VARCHAR(24) NULL,
      emailed_at VARCHAR(64) NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_settings (
      id INT PRIMARY KEY,
      slot_duration INT NOT NULL DEFAULT 45,
      buffer_time INT NOT NULL DEFAULT 0,
      sessions LONGTEXT NULL,
      weekly LONGTEXT NULL,
      locations LONGTEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS doctor_availability (
      id VARCHAR(64) PRIMARY KEY,
      override_date VARCHAR(16) NOT NULL,
      override_type VARCHAR(32) NOT NULL,
      blocked_slots TEXT NULL,
      reason VARCHAR(255) NOT NULL DEFAULT '',
      doctor_slug VARCHAR(64) NULL,
      created_at VARCHAR(64) NOT NULL,
      INDEX idx_override_date (override_date),
      INDEX idx_override_doctor (doctor_slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS doctor_clinic_settings (
      doctor_slug VARCHAR(64) PRIMARY KEY,
      slot_duration INT NOT NULL DEFAULT 45,
      buffer_time INT NOT NULL DEFAULT 0,
      sessions TEXT NULL,
      weekly LONGTEXT NULL,
      locations TEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_patient_details (
      patient_id INT PRIMARY KEY,
      gender VARCHAR(32) NULL,
      blood_group VARCHAR(16) NULL,
      address TEXT NULL,
      vitals_history LONGTEXT NULL,
      medical_history LONGTEXT NULL,
      visit_notes LONGTEXT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_pathology_samples (
      id VARCHAR(64) PRIMARY KEY,
      sample_json LONGTEXT NOT NULL,
      created_at VARCHAR(64) NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS clinic_medicine_inventory (
      medicine_id VARCHAR(64) PRIMARY KEY,
      current_stock INT NULL,
      unit_price DECIMAL(10,2) NULL,
      reorder_level INT NULL,
      last_restocked VARCHAR(64) NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn(pool, "appointments", "consultation_type", "VARCHAR(32) NULL");
  await ensureColumn(pool, "appointments", "location", "VARCHAR(255) NULL");
  await ensureColumn(pool, "appointments", "doctor_slug", "VARCHAR(64) NULL");
  await ensureColumn(pool, "appointments", "doctor_name", "VARCHAR(255) NULL");
  await ensureColumn(pool, "appointments", "visit_type", "VARCHAR(20) NULL");
  await ensureColumn(pool, "prescriptions", "follow_up_date", "VARCHAR(16) NULL");
  await ensureColumn(pool, "prescriptions", "follow_up_instructions", "TEXT NULL");
  await ensureColumn(pool, "prescriptions", "letterhead_json", "LONGTEXT NULL");
  await ensureColumn(pool, "prescriptions", "template", "VARCHAR(24) NULL");
  await ensureColumn(pool, "prescriptions", "emailed_at", "VARCHAR(64) NULL");
  await ensureColumn(pool, "doctor_availability", "doctor_slug", "VARCHAR(64) NULL");
  await ensureColumn(pool, "clinic_settings", "sessions", "LONGTEXT NULL");
  await ensureColumn(pool, "clinic_settings", "weekly", "LONGTEXT NULL");
  await ensureColumn(pool, "clinic_settings", "locations", "LONGTEXT NULL");
  await ensureColumn(pool, "doctor_clinic_settings", "weekly", "LONGTEXT NULL");
  await ensureColumn(pool, "doctor_clinic_settings", "locations", "TEXT NULL");
}

export async function getClinicDataContext() {
  const context = await requireClinicDatabase();
  globalThis.__appointifyClinicDataSchemasV2 ??= {};
  const cached = globalThis.__appointifyClinicDataSchemasV2[context.session.clinic];
  if (!cached) {
    const schema = initializeSchema(context.pool).catch((error) => {
      delete globalThis.__appointifyClinicDataSchemasV2?.[context.session.clinic];
      throw error;
    });
    globalThis.__appointifyClinicDataSchemasV2[context.session.clinic] = schema;
    await schema;
  } else {
    await cached;
  }
  return context;
}

export function clinicApiError(error: unknown, operation: string) {
  if (error instanceof ClinicDataValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof ClinicDataNotFoundError) {
    return Response.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ClinicUnauthenticatedError) {
    return Response.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ClinicAuthConfigurationError) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  console.error(`[clinic-api] ${operation} failed`, error);
  return Response.json({ error: `Failed to ${operation}.` }, { status: 500 });
}

export function hasClinicRole(
  role: string,
  allowed: readonly ("admin" | "doctor" | "receptionist" | "pharmacist")[]
) {
  return allowed.includes(role as (typeof allowed)[number]);
}

export async function listAppointments(pool: Pool, doctorSlug?: string) {
  const [rows] = doctorSlug
    ? await pool.execute<AppointmentRow[]>(
        `SELECT * FROM appointments WHERE doctor_slug = ?
         ORDER BY appointment_date DESC, appointment_time DESC`,
        [doctorSlug]
      )
    : await pool.execute<AppointmentRow[]>(
        `SELECT * FROM appointments ORDER BY appointment_date DESC, appointment_time DESC`
      );
  return rows.map(mapAppointment);
}

async function syncPatientAndPayment(
  connection: PoolConnection,
  appointment: Appointment
) {
  const email = appointment.patientEmail?.trim().toLowerCase() || "";
  const createdAt = appointment.createdAt || nowIso();
  const paymentId = `PAY-${appointment.id}`;
  await connection.execute(
    `INSERT INTO payments (
       payment_id, appointment_id, patient_name, patient_email, patient_phone,
       amount, payment_method, payment_status, paid_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       patient_name = VALUES(patient_name),
       patient_email = IF(VALUES(patient_email) = '', patient_email, VALUES(patient_email)),
       patient_phone = VALUES(patient_phone), amount = VALUES(amount),
       payment_method = VALUES(payment_method), payment_status = VALUES(payment_status),
       paid_at = VALUES(paid_at)`,
    [
      paymentId,
      appointment.id,
      appointment.patientName,
      email,
      appointment.patientPhone,
      appointment.fee,
      appointment.paymentMethod || "Pending",
      appointment.paymentStatus,
      createdAt,
    ]
  );
  if (!email) return;
  const [stats] = await connection.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total_bookings,
       COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status <> 'cancelled'
         THEN amount ELSE 0 END), 0) AS total_paid,
       MAX(appointment_date) AS last_visit_date
     FROM appointments WHERE LOWER(email) = ?`,
    [email]
  );
  await connection.execute(
    `INSERT INTO patients (
       email, full_name, phone, age, total_bookings, total_paid, last_visit_date, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name), phone = VALUES(phone), age = VALUES(age),
       total_bookings = VALUES(total_bookings), total_paid = VALUES(total_paid),
       last_visit_date = VALUES(last_visit_date), updated_at = VALUES(updated_at)`,
    [
      email,
      appointment.patientName,
      appointment.patientPhone,
      appointment.patientAge || 0,
      Number(stats[0]?.total_bookings) || 0,
      Number(stats[0]?.total_paid) || 0,
      stats[0]?.last_visit_date || null,
      createdAt,
      nowIso(),
    ]
  );
}

function appointmentFromInput(input: Record<string, unknown>): Appointment {
  const id = text(input.id, 64) || randomUUID();
  const date = text(input.date, 10);
  const time = text(input.time, 8);
  const patientName = text(input.patientName, 255);
  const patientPhone = text(input.patientPhone, 32);
  const patientEmail = text(input.patientEmail, 255).toLowerCase();
  if (
    !patientName ||
    !patientPhone ||
    (patientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{2}:\d{2}/.test(time)
  ) {
    throw new ClinicDataValidationError("Patient name, valid email and phone, and a valid appointment date/time are required.");
  }
  const status = ["confirmed", "completed", "cancelled", "no-show"].includes(String(input.status))
    ? String(input.status)
    : "confirmed";
  const paymentStatus = ["paid", "pending", "refunded"].includes(String(input.paymentStatus))
    ? String(input.paymentStatus)
    : "pending";
  const method = ["Cash", "UPI", "Card", "NetBanking", "Razorpay", "Pending"].includes(
    String(input.paymentMethod)
  )
    ? String(input.paymentMethod)
    : "Pending";
  const amount = Number(input.fee);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new ClinicDataValidationError("A valid consultation fee is required.");
  }
  const consultationMode = text(input.consultationMode, 40);
  if (!["In-Clinic (Offline)", "Online Video (Google Meet)"].includes(consultationMode)) {
    throw new ClinicDataValidationError("A valid consultation mode is required.");
  }
  return {
    id,
    date,
    time,
    patientName,
    patientPhone,
    patientEmail,
    patientAge: Math.max(0, Number(input.patientAge) || 0),
    doctorName: text(input.doctorName, 255),
    doctorSlug: text(input.doctorSlug, 64),
    visitType: input.visitType === "Follow-up" ? "Follow-up" : "First Visit",
    consultationMode: consultationMode.includes("Offline")
      ? "In-Clinic (Offline)"
      : "Online Video (Google Meet)",
    meetLink: text(input.meetLink, 2000) || undefined,
    status: status as Appointment["status"],
    paymentStatus: paymentStatus as Appointment["paymentStatus"],
    paymentMethod: method as Appointment["paymentMethod"],
    fee: amount,
    notes: text(input.notes, 4000),
    reason: text(input.reason, 255) || (input.visitType === "Follow-up" ? "Follow-up" : "Consultation"),
    location: text(input.location, 255) || undefined,
    createdAt: text(input.createdAt, 64) || nowIso(),
  };
}

export async function saveAppointment(
  pool: Pool,
  input: Record<string, unknown>
) {
  const appointment = appointmentFromInput(input);
  const appointmentCreatedAt = appointment.createdAt || nowIso();
  const appointmentReason = appointment.reason || "Consultation";
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (!appointment.patientEmail) {
      const [existing] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM appointments WHERE id = ? LIMIT 1`,
        [appointment.id]
      );
      if (!existing[0]) {
        throw new ClinicDataValidationError("Patient email is required for a new appointment.");
      }
    }
    await connection.execute(
      `INSERT INTO appointments (
        id, full_name, phone, email, age, reason, appointment_date, appointment_time,
        message, meet_link, status, payment_status, amount, payment_method, payment_id,
        paid_at, notes, consultation_type, location, doctor_slug, doctor_name, visit_type, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name), phone = VALUES(phone), email = VALUES(email),
        age = VALUES(age), reason = VALUES(reason), appointment_date = VALUES(appointment_date),
        appointment_time = VALUES(appointment_time), message = VALUES(message),
        meet_link = VALUES(meet_link), status = VALUES(status), payment_status = VALUES(payment_status),
        amount = VALUES(amount), payment_method = VALUES(payment_method), payment_id = VALUES(payment_id),
        paid_at = VALUES(paid_at), notes = VALUES(notes), consultation_type = VALUES(consultation_type),
        location = VALUES(location), doctor_slug = VALUES(doctor_slug), doctor_name = VALUES(doctor_name),
        visit_type = VALUES(visit_type)`,
      [
        appointment.id,
        appointment.patientName,
        appointment.patientPhone,
        appointment.patientEmail || "",
        appointment.patientAge || 0,
        appointmentReason,
        appointment.date,
        appointment.time,
        appointment.notes || "",
        appointment.meetLink || null,
        appointment.status,
        appointment.paymentStatus,
        appointment.fee,
        appointment.paymentMethod || "Pending",
        `PAY-${appointment.id}`,
        appointment.paymentStatus === "pending" ? null : appointmentCreatedAt,
        appointment.notes || "",
        appointment.consultationMode.includes("Offline") ? "offline" : "online",
        appointment.location || null,
        appointment.doctorSlug || null,
        appointment.doctorName || null,
        appointment.visitType === "Follow-up" ? "follow_up" : "first",
        appointmentCreatedAt,
      ]
    );
    await syncPatientAndPayment(connection, appointment);
    await connection.commit();
    return appointment;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function deleteAppointment(pool: Pool, id: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<AppointmentRow[]>(
      `SELECT * FROM appointments WHERE id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      await connection.rollback();
      return false;
    }
    const email = rows[0].email.trim().toLowerCase();
    await connection.execute(`DELETE FROM payments WHERE appointment_id = ?`, [id]);
    await connection.execute(`DELETE FROM prescriptions WHERE appointment_id = ?`, [id]);
    await connection.execute(`DELETE FROM appointments WHERE id = ?`, [id]);
    const [remaining] = await connection.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS count FROM appointments WHERE LOWER(email) = ?`,
      [email]
    );
    if (Number(remaining[0]?.count) === 0) {
      const [profile] = await connection.execute<RowDataPacket[]>(
        `SELECT p.id FROM patients p
         INNER JOIN clinic_patient_details d ON d.patient_id = p.id
         WHERE p.email = ? LIMIT 1`,
        [email]
      );
      if (profile.length === 0) {
        await connection.execute(`DELETE FROM patients WHERE email = ?`, [email]);
      } else {
        await connection.execute(
          `UPDATE patients SET total_bookings = 0, total_paid = 0,
           last_visit_date = NULL, updated_at = ? WHERE email = ?`,
          [nowIso(), email]
        );
      }
    } else {
      const [latest] = await connection.execute<AppointmentRow[]>(
        `SELECT * FROM appointments WHERE LOWER(email) = ?
         ORDER BY appointment_date DESC LIMIT 1`,
        [email]
      );
      if (latest[0]) await syncPatientAndPayment(connection, mapAppointment(latest[0]));
    }
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listPatients(pool: Pool, doctorSlug?: string) {
  const [rows] = await pool.execute<PatientRow[]>(`
    SELECT p.id, p.email, p.full_name, p.phone, p.age, p.total_bookings, p.total_paid,
      p.last_visit_date,
      COALESCE((SELECT SUM(a.amount) FROM appointments a
        WHERE LOWER(a.email) = LOWER(p.email) AND a.payment_status = 'pending'
          AND a.status <> 'cancelled'), 0) AS outstanding_balance,
      (SELECT r.follow_up_date FROM prescriptions r
        WHERE LOWER(r.patient_email) = LOWER(p.email) AND r.follow_up_date IS NOT NULL
          AND r.follow_up_date <> '' ORDER BY r.prescription_date DESC LIMIT 1) AS next_follow_up_date,
      d.gender, d.blood_group, d.address, d.vitals_history, d.medical_history, d.visit_notes
    FROM patients p
    LEFT JOIN clinic_patient_details d ON d.patient_id = p.id
    WHERE (? IS NULL OR EXISTS (
      SELECT 1 FROM appointments ap
      WHERE LOWER(ap.email) = LOWER(p.email) AND ap.doctor_slug = ?
    ))
    ORDER BY p.updated_at DESC, p.full_name ASC
  `, [doctorSlug || null, doctorSlug || null]);
  return rows.map(mapPatient);
}

export async function savePatient(pool: Pool, input: Record<string, unknown>) {
  const id = text(input.id, 64);
  const name = text(input.name, 255);
  const phone = text(input.phone, 32);
  const email = text(input.email, 255).toLowerCase();
  if (!name || !phone || !email) {
    throw new ClinicDataValidationError("Patient name, phone, and email are required.");
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (/^\d+$/.test(id)) {
      const [existingPatients] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM patients WHERE id = ? LIMIT 1`,
        [Number(id)]
      );
      if (!existingPatients[0]) {
        throw new ClinicDataNotFoundError("Patient not found.");
      }
      await connection.execute(
        `UPDATE patients SET email = ?, full_name = ?, phone = ?, age = ?, updated_at = ?
         WHERE id = ?`,
        [email, name, phone, Math.max(0, Number(input.age) || 0), nowIso(), Number(id)]
      );
    } else {
      await connection.execute(
        `INSERT INTO patients (email, full_name, phone, age, total_bookings, total_paid,
          last_visit_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 0, NULL, ?, ?)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone),
          age = VALUES(age), updated_at = VALUES(updated_at)`,
        [email, name, phone, Math.max(0, Number(input.age) || 0), nowIso(), nowIso()]
      );
    }
    const [patientRows] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM patients WHERE email = ? LIMIT 1`,
      [email]
    );
    const patientId = Number(patientRows[0]?.id);
    if (!patientId) throw new Error("The patient record could not be saved.");
    const medicalHistory =
      input.medicalHistory && typeof input.medicalHistory === "object"
        ? JSON.stringify(input.medicalHistory)
        : JSON.stringify(emptyMedicalHistory());
    await connection.execute(
      `INSERT INTO clinic_patient_details (
        patient_id, gender, blood_group, address, vitals_history,
        medical_history, visit_notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE gender = VALUES(gender), blood_group = VALUES(blood_group),
        address = VALUES(address), vitals_history = VALUES(vitals_history),
        medical_history = VALUES(medical_history), visit_notes = VALUES(visit_notes),
        updated_at = VALUES(updated_at)`,
      [
        patientId,
        text(input.gender, 32) || null,
        text(input.bloodGroup, 16) || null,
        text(input.address, 2000) || null,
        JSON.stringify(Array.isArray(input.vitalsHistory) ? input.vitalsHistory : []),
        medicalHistory,
        JSON.stringify(Array.isArray(input.visitNotes) ? input.visitNotes : []),
        nowIso(),
      ]
    );
    await connection.commit();
    const [savedRows] = await pool.execute<PatientRow[]>(
      `SELECT p.id, p.email, p.full_name, p.phone, p.age, p.total_bookings, p.total_paid,
        p.last_visit_date,
        COALESCE((SELECT SUM(a.amount) FROM appointments a
          WHERE LOWER(a.email) = LOWER(p.email) AND a.payment_status = 'pending'
            AND a.status <> 'cancelled'), 0) AS outstanding_balance,
        (SELECT r.follow_up_date FROM prescriptions r
          WHERE LOWER(r.patient_email) = LOWER(p.email) AND r.follow_up_date IS NOT NULL
            AND r.follow_up_date <> '' ORDER BY r.prescription_date DESC LIMIT 1) AS next_follow_up_date,
        d.gender, d.blood_group, d.address, d.vitals_history, d.medical_history, d.visit_notes
       FROM patients p LEFT JOIN clinic_patient_details d ON d.patient_id = p.id
       WHERE p.id = ? LIMIT 1`,
      [patientId]
    );
    return mapPatient(savedRows[0]);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listPathologySamples(pool: Pool, doctorName?: string) {
  const [rows] = await pool.execute<(RowDataPacket & { id: string; sample_json: string })[]>(
    `SELECT id, sample_json FROM clinic_pathology_samples ORDER BY created_at DESC`
  );
  const samples = rows.map(mapPathologySample);
  return doctorName
    ? samples.filter((sample) => sample.orderedByDoctor === doctorName)
    : samples;
}

export async function savePathologySample(
  pool: Pool,
  input: Record<string, unknown>
) {
  const sample = input as unknown as PathologySample;
  const id = text(sample.id, 64) || `LAB-${randomUUID()}`;
  const patientName = text(sample.patientName, 255);
  const testName = text(sample.testName, 255);
  if (!patientName || !testName) {
    throw new ClinicDataValidationError("Patient name and test name are required.");
  }
  const saved: PathologySample = {
    ...sample,
    id,
    patientName,
    testName,
    patientPhone: text(sample.patientPhone, 32),
  };
  await pool.execute(
    `INSERT INTO clinic_pathology_samples (id, sample_json, created_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE sample_json = VALUES(sample_json), updated_at = VALUES(updated_at)`,
    [id, JSON.stringify(saved), nowIso(), nowIso()]
  );
  return saved;
}

function scheduleToParts(schedule: string) {
  const [morning, afternoon, night] = schedule.split("-");
  return {
    morning: morning === "1",
    afternoon: afternoon === "1",
    night: night === "1",
  };
}

function partsToSchedule(medicine: Record<string, unknown>) {
  return [
    medicine.morning ? "1" : "0",
    medicine.afternoon ? "1" : "0",
    medicine.night ? "1" : "0",
  ].join("-");
}

function letterheadFromInput(value: unknown): PrescriptionLetterhead | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const letterhead = {
    clinicName: text(raw.clinicName, 255),
    doctorName: text(raw.doctorName, 255),
    qualification: text(raw.qualification, 255),
    address: text(raw.address, 1000),
    phone: text(raw.phone, 64),
    footer: text(raw.footer, 1000),
  };
  return Object.values(letterhead).some(Boolean) ? letterhead : undefined;
}

function mapPrescriptionRow(row: RowDataPacket): PrescriptionRecord {
  const storedMedicines = parseJson<Record<string, unknown>[]>(row.medicines, []);
  const letterhead = parseJson<PrescriptionLetterhead | null>(row.letterhead_json, null);
  return {
    id: String(row.id),
    appointmentId: String(row.appointment_id || ""),
    patientName: String(row.patient_name),
    patientPhone: String(row.patient_phone),
    patientEmail: String(row.patient_email || ""),
    patientAge: Number(row.patient_age) || 0,
    date: dateOnly(row.prescription_date),
    diagnosis: String(row.diagnosis || ""),
    medicines: storedMedicines.map((medicine, index) => ({
      id: String(medicine.id || `rx-med-${index}`),
      name: String(medicine.name || ""),
      potency: String(medicine.potency || ""),
      dosageSchedule: String(medicine.dosageSchedule || partsToSchedule(medicine)),
      timing:
        medicine.timing === "before"
          ? "Before food"
          : medicine.timing === "after"
            ? "After food"
            : medicine.timing === "with"
              ? "With food"
              : "Any time",
      duration: String(medicine.duration || ""),
      quantity: String(medicine.quantity || ""),
      instructions: String(medicine.instructions || ""),
    })),
    dietAdvice: String(row.advice || ""),
    followUpInstructions: String(row.follow_up_instructions || row.follow_up || ""),
    followUpDate: String(row.follow_up_date || ""),
    letterhead: letterhead || undefined,
    template: row.template === "modern" || row.template === "minimal" ? row.template : "classic",
    doctorName: "",
  };
}

export async function getPrescriptionByAppointment(
  pool: Pool,
  appointmentId: string
): Promise<PrescriptionRecord | null> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, appointment_id, patient_name, patient_email, patient_phone, patient_age,
      prescription_date, diagnosis, medicines, advice, follow_up, follow_up_date,
      follow_up_instructions, letterhead_json, template
     FROM prescriptions WHERE appointment_id = ? LIMIT 1`,
    [appointmentId]
  );
  return rows[0] ? mapPrescriptionRow(rows[0]) : null;
}

export async function listPrescriptionsByPatient(
  pool: Pool,
  patientEmail: string
): Promise<PrescriptionRecord[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, appointment_id, patient_name, patient_email, patient_phone, patient_age,
      prescription_date, diagnosis, medicines, advice, follow_up, follow_up_date,
      follow_up_instructions, letterhead_json, template
     FROM prescriptions WHERE LOWER(patient_email) = ?
     ORDER BY prescription_date DESC, updated_at DESC LIMIT 50`,
    [patientEmail.trim().toLowerCase()]
  );
  return rows.map(mapPrescriptionRow);
}

export async function savePrescription(
  pool: Pool,
  input: Record<string, unknown>
): Promise<PrescriptionRecord> {
  const id = text(input.id, 64) || `RX-${randomUUID()}`;
  const suppliedAppointmentId = text(input.appointmentId, 64);
  const appointmentId = suppliedAppointmentId || `adhoc:${id}`;
  const patientName = text(input.patientName, 255);
  const patientPhone = text(input.patientPhone, 32);
  if (!patientName || !patientPhone) {
    throw new ClinicDataValidationError("Patient name and phone are required for a prescription.");
  }
  const medicineItems = Array.isArray(input.medicines) ? input.medicines : [];
  const medicines = medicineItems
    .filter((medicine): medicine is Record<string, unknown> =>
      typeof medicine === "object" && medicine !== null
    )
    .map((medicine) => {
      const { morning, afternoon, night } = scheduleToParts(
        text(medicine.dosageSchedule, 12) || "0-0-0"
      );
      const timing = text(medicine.timing, 32).toLowerCase();
      return {
        name: text(medicine.name, 200),
        potency: text(medicine.potency, 50),
        quantity: text(medicine.quantity, 100),
        dosageSchedule: text(medicine.dosageSchedule, 12) === "SOS" ? "SOS" : undefined,
        morning,
        afternoon,
        night,
        timing:
          timing.includes("before") ? "before" :
          timing.includes("after") ? "after" :
          timing.includes("with") ? "with" : "any",
        duration: text(medicine.duration, 100),
        instructions: text(medicine.instructions, 500),
      };
    })
    .filter((medicine) => medicine.name);
  if (medicines.length === 0) {
    throw new ClinicDataValidationError("Add at least one medicine before saving the prescription.");
  }
  const [existing] = await pool.execute<RowDataPacket[]>(
    `SELECT id, created_at FROM prescriptions WHERE appointment_id = ? LIMIT 1`,
    [appointmentId]
  );
  const existingId = existing[0]?.id || id;
  const [appointmentRows] = suppliedAppointmentId
    ? await pool.execute<RowDataPacket[]>(
        `SELECT email, age FROM appointments WHERE id = ? LIMIT 1`,
        [suppliedAppointmentId]
      )
    : [[] as RowDataPacket[]];
  if (suppliedAppointmentId && !appointmentRows[0]) {
    throw new ClinicDataNotFoundError("Appointment not found.");
  }
  const patientEmail =
    text(appointmentRows[0]?.email, 255).toLowerCase() ||
    text(input.patientEmail, 255).toLowerCase();
  if (!patientEmail) {
    throw new ClinicDataValidationError("Patient email is required for a prescription.");
  }
  const requestedPrescriptionDate = text(input.date, 16);
  if (requestedPrescriptionDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedPrescriptionDate)) {
    throw new ClinicDataValidationError("Enter a valid prescription date.");
  }
  const prescriptionDate = requestedPrescriptionDate || new Date().toISOString().slice(0, 10);
  const requestedFollowUpDate = text(input.followUpDate, 16);
  if (requestedFollowUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedFollowUpDate)) {
    throw new ClinicDataValidationError("Enter a valid follow-up date.");
  }
  const followUpDate = requestedFollowUpDate || null;
  const letterhead = letterheadFromInput(input.letterhead);
  const template = ["classic", "modern", "minimal"].includes(text(input.template, 24))
    ? text(input.template, 24)
    : "classic";
  const now = nowIso();
  await pool.execute(
    `INSERT INTO prescriptions (
       id, appointment_id, patient_name, patient_email, patient_phone, patient_age,
       prescription_date, diagnosis, medicines, advice, follow_up, follow_up_date,
       follow_up_instructions, letterhead_json, template, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE patient_name = VALUES(patient_name),
       patient_email = VALUES(patient_email), patient_phone = VALUES(patient_phone),
       patient_age = VALUES(patient_age), prescription_date = VALUES(prescription_date),
       diagnosis = VALUES(diagnosis), medicines = VALUES(medicines), advice = VALUES(advice),
       follow_up = VALUES(follow_up), follow_up_date = VALUES(follow_up_date),
       follow_up_instructions = VALUES(follow_up_instructions),
       letterhead_json = VALUES(letterhead_json),
       template = VALUES(template),
       updated_at = VALUES(updated_at)`,
    [
      existingId,
      appointmentId,
      patientName,
      patientEmail,
      patientPhone,
      Number(appointmentRows[0]?.age || input.patientAge) || 0,
      prescriptionDate,
      text(input.diagnosis, 4000),
      JSON.stringify(medicines),
      text(input.dietAdvice, 4000),
      text(input.followUpInstructions, 255),
      followUpDate,
      text(input.followUpInstructions, 4000),
      letterhead ? JSON.stringify(letterhead) : null,
      template,
      existing[0]?.created_at || now,
      now,
    ]
  );
  const saved = await getPrescriptionByAppointment(pool, appointmentId);
  if (!saved) throw new Error("The prescription could not be saved.");
  return { ...saved, doctorName: text(input.doctorName, 255) };
}

function mapMedicine(row: RowDataPacket): MedicineInventoryItem {
  const tracked = row.inventory_id !== null && row.inventory_id !== undefined;
  const stock = Number(row.current_stock) || 0;
  const reorderLevel = Number(row.reorder_level) || 0;
  const status = !tracked
    ? "Not Tracked"
    : stock <= 0
      ? "Out of Stock"
      : stock <= reorderLevel
        ? "Low Stock"
        : "In Stock";
  return {
    id: row.id,
    name: row.name,
    genericName: row.notes || "",
    notes: row.notes || "",
    category: row.category || "General",
    form: row.form || "",
    potency: row.potency || "",
    currentStock: stock,
    unitPrice: Number(row.unit_price) || 0,
    reorderLevel,
    status,
    lastRestocked: row.last_restocked || undefined,
  };
}

export async function listMedicines(pool: Pool) {
  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT m.id, m.name, m.potency, m.form, m.category, m.notes,
      i.medicine_id AS inventory_id, i.current_stock, i.unit_price,
      i.reorder_level, i.last_restocked
    FROM medicines m
    LEFT JOIN clinic_medicine_inventory i ON i.medicine_id = m.id
    ORDER BY m.name ASC
  `);
  return rows.map(mapMedicine);
}

export async function saveMedicine(pool: Pool, input: Record<string, unknown>) {
  const id = text(input.id, 64) || randomUUID();
  const name = text(input.name, 255);
  if (!name) throw new ClinicDataValidationError("Medicine name is required.");
  const createdAt = nowIso();
  const inventoryTracked =
    input.status !== "Not Tracked" &&
    (input.currentStock !== undefined ||
      input.unitPrice !== undefined ||
      input.reorderLevel !== undefined);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO medicines (id, name, potency, form, category, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), potency = VALUES(potency),
        form = VALUES(form), category = VALUES(category), notes = VALUES(notes), updated_at = VALUES(updated_at)`,
      [
        id,
        name,
        text(input.potency, 255),
        text(input.form, 100),
        text(input.category, 150) || "General",
        text(input.notes, 4000) || null,
        createdAt,
        createdAt,
      ]
    );
    if (inventoryTracked) {
      await connection.execute(
        `INSERT INTO clinic_medicine_inventory (
          medicine_id, current_stock, unit_price, reorder_level, last_restocked, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE current_stock = VALUES(current_stock),
          unit_price = VALUES(unit_price), reorder_level = VALUES(reorder_level),
          last_restocked = VALUES(last_restocked), updated_at = VALUES(updated_at)`,
        [
          id,
          Math.max(0, Number(input.currentStock) || 0),
          Math.max(0, Number(input.unitPrice) || 0),
          Math.max(0, Number(input.reorderLevel) || 0),
          text(input.lastRestocked, 64) || null,
          createdAt,
        ]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT m.id, m.name, m.potency, m.form, m.category, m.notes,
      i.medicine_id AS inventory_id, i.current_stock, i.unit_price,
      i.reorder_level, i.last_restocked
     FROM medicines m LEFT JOIN clinic_medicine_inventory i ON i.medicine_id = m.id
     WHERE m.id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) throw new Error("The medicine could not be saved.");
  return mapMedicine(rows[0]);
}

export async function listMedicineCategories(pool: Pool) {
  const [rows] = await pool.execute<RowDataPacket[]>(`
    SELECT c.id, c.name, c.description, COUNT(m.id) AS medicine_count
    FROM medicine_categories c
    LEFT JOIN medicines m ON m.category = c.name
    GROUP BY c.id, c.name, c.description
    ORDER BY c.name ASC
  `);
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: String(row.description || ""),
    medicineCount: Number(row.medicine_count) || 0,
  }));
}

export async function listClinicDoctors(pool: Pool, doctorSlug?: string) {
  const [rows] = doctorSlug
    ? await pool.execute<RowDataPacket[]>(
        `SELECT id, name, doctor_slug FROM admin_users
         WHERE active = 1 AND role = 'doctor' AND doctor_slug = ? LIMIT 1`,
        [doctorSlug]
      )
    : await pool.execute<RowDataPacket[]>(`
        SELECT id, name, doctor_slug FROM admin_users
        WHERE active = 1 AND role = 'doctor' AND doctor_slug IS NOT NULL AND doctor_slug <> ''
        ORDER BY name ASC
      `);
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.doctor_slug),
  } satisfies ClinicDoctorProfile));
}

export async function saveMedicineCategory(
  pool: Pool,
  input: Record<string, unknown>,
  isUpdate = false
) {
  const id = text(input.id, 64) || `CAT-${randomUUID()}`;
  const name = text(input.name, 150);
  if (!name) throw new ClinicDataValidationError("Category name is required.");
  const description = text(input.description, 2000);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (isUpdate) {
      const [existing] = await connection.execute<RowDataPacket[]>(
        `SELECT name FROM medicine_categories WHERE id = ? LIMIT 1`,
        [id]
      );
      if (!existing[0]) throw new ClinicDataNotFoundError("Medicine category not found.");
      const oldName = String(existing[0].name);
      await connection.execute(
        `UPDATE medicine_categories SET name = ?, description = ?, updated_at = ? WHERE id = ?`,
        [name, description, nowIso(), id]
      );
      if (oldName !== name) {
        await connection.execute(`UPDATE medicines SET category = ? WHERE category = ?`, [
          name,
          oldName,
        ]);
      }
    } else {
      await connection.execute(
        `INSERT INTO medicine_categories (id, name, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [id, name, description, nowIso(), nowIso()]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return { id, name, description };
}

export async function deleteMedicine(pool: Pool, id: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(`DELETE FROM clinic_medicine_inventory WHERE medicine_id = ?`, [id]);
    const [result] = await connection.execute<ResultSetHeader>(
      `DELETE FROM medicines WHERE id = ?`,
      [id]
    );
    await connection.commit();
    return result.affectedRows > 0;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function deleteMedicineCategory(pool: Pool, id: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT name FROM medicine_categories WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!rows[0]) {
      await connection.rollback();
      return false;
    }
    await connection.execute(`UPDATE medicines SET category = 'General' WHERE category = ?`, [
      rows[0].name,
    ]);
    await connection.execute(`DELETE FROM medicine_categories WHERE id = ?`, [id]);
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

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

export function calculateRevenue(appointments: Appointment[]): RevenueSummary {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  const paid = appointments.filter(
    (appointment) =>
      appointment.paymentStatus === "paid" && appointment.status !== "cancelled"
  );
  const amount = (appointment: Appointment) => Number(appointment.fee) || 0;
  const sum = (items: Appointment[]) => items.reduce((total, item) => total + amount(item), 0);
  const methodCounts = new Map<string, { count: number; amount: number }>();
  const reasonCounts = new Map<string, { count: number; revenue: number }>();
  for (const appointment of paid) {
    const method = appointment.paymentMethod || "Unknown";
    const current = methodCounts.get(method) || { count: 0, amount: 0 };
    current.count += 1;
    current.amount += amount(appointment);
    methodCounts.set(method, current);
  }
  for (const appointment of appointments) {
    const reason = appointment.reason || "Consultation";
    const current = reasonCounts.get(reason) || { count: 0, revenue: 0 };
    current.count += 1;
    if (appointment.paymentStatus === "paid" && appointment.status !== "cancelled") {
      current.revenue += amount(appointment);
    }
    reasonCounts.set(reason, current);
  }
  const daily = Array.from({ length: 31 }, (_, index) => {
    const offset = index - 15;
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
    const iso = date.toISOString().slice(0, 10);
    const dayAppointments = appointments.filter((item) => item.date === iso && item.status !== "cancelled");
    const dayNum = date.getUTCDate();
    const monthShort = date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
    return {
      date: iso,
      label: `${dayNum} ${monthShort}`,
      dayNum,
      revenue: sum(dayAppointments.filter((item) => item.paymentStatus === "paid")),
      bookings: dayAppointments.length,
      isToday: iso === today,
    };
  });
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthly = monthNames.map((month, monthIndex) => {
    const prefix = `${currentYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    const monthAppointments = paid.filter((item) => item.date.startsWith(prefix));
    return { month, monthIndex, revenue: sum(monthAppointments), bookings: monthAppointments.length };
  });
  const yearly = Array.from({ length: 3 }, (_, index) => currentYear - 2 + index).map((year) => {
    const yearAppointments = paid.filter((item) => item.date.startsWith(String(year)));
    return { year, revenue: sum(yearAppointments), bookings: yearAppointments.length };
  });
  const allTime = sum(paid);
  return {
    totalRevenue: allTime,
    todayRevenue: sum(paid.filter((item) => item.date === today)),
    thisMonthRevenue: sum(paid.filter((item) => item.date.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`))),
    thisYearRevenue: sum(paid.filter((item) => item.date.startsWith(String(currentYear)))),
    pendingReceivables: sum(appointments.filter((item) => item.paymentStatus === "pending" && item.status !== "cancelled")),
    paymentMethods: [...methodCounts.entries()].map(([method, stats]) => ({
      method,
      count: stats.count,
      amount: stats.amount,
      percentage: allTime > 0 ? Math.round((stats.amount / allTime) * 100) : 0,
    })),
    reasonBreakdown: [...reasonCounts.entries()].map(([reason, stats]) => ({ reason, ...stats })),
    daily,
    monthly,
    yearly,
  };
}

export async function getPatientById(pool: Pool, id: string) {
  return (await listPatients(pool)).find((patient) => patient.id === id) || null;
}

export async function removePathologySample(pool: Pool, id: string) {
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM clinic_pathology_samples WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
