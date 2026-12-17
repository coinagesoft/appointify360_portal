import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import type { Appointment, PathologySample, PatientRecord } from "@/components/admin/types";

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

export interface AppointmentRow extends RowDataPacket {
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
  form_responses: string | null;
  created_at: string;
}

export interface PatientRow extends RowDataPacket {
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

export function nowIso() {
  return new Date().toISOString();
}

export function text(value: unknown, maxLength = 1000) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function dateOnly(value: unknown) {
  return String(value || "").slice(0, 10);
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  const parsed: unknown = JSON.parse(value);
  return parsed as T;
}

export function emptyMedicalHistory(): PatientRecord["medicalHistory"] {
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

export function mapAppointment(row: AppointmentRow): Appointment {
  const isOffline =
    row.consultation_type === "offline" ||
    (!row.meet_link && row.payment_method === "Cash");

  let formResponses: { label: string; value: string }[] = [];
  try {
    const parsed: unknown = JSON.parse(row.form_responses || "[]");
    if (Array.isArray(parsed)) formResponses = parsed.flatMap((entry) =>
      entry && typeof entry === "object" && typeof entry.label === "string" && typeof entry.value === "string"
        ? [{ label: entry.label, value: entry.value }]
        : []
    );
  } catch { /* Legacy and malformed rows simply have no form responses. */ }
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
    formResponses,
    reason: row.reason || "",
    location: row.location || undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

export function mapPatient(row: PatientRow): PatientRecord {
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

export function mapPathologySample(row: { id: string; sample_json: string }): PathologySample {
  return JSON.parse(row.sample_json) as PathologySample;
}
