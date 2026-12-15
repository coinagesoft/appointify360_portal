import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import type { PrescriptionLetterhead, PrescriptionRecord } from "@/components/admin/types";
import { ClinicDataNotFoundError, ClinicDataValidationError, dateOnly, nowIso, parseJson, text } from "./shared";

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
