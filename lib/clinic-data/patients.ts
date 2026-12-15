import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { ClinicDataNotFoundError, ClinicDataValidationError, mapPatient, nowIso, text } from "./shared";
import { emptyMedicalHistory } from "./shared";
import type { PatientRow } from "./shared";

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

export async function getPatientById(pool: Pool, id: string) {
  return (await listPatients(pool)).find((patient) => patient.id === id) || null;
}
