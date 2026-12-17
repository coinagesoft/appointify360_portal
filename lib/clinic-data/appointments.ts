import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { Appointment } from "@/components/admin/types";
import { ClinicDataNotFoundError, ClinicDataValidationError, dateOnly, emptyMedicalHistory, mapAppointment, mapPatient, nowIso, parseJson, text } from "./shared";
import type { AppointmentRow } from "./shared";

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
  const formResponses = Array.isArray(input.formResponses) ? input.formResponses.slice(0, 12).flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const response = entry as Record<string, unknown>;
    const label = text(response.label, 80);
    const value = text(response.value, 2000);
    return label && value ? [{ label, value }] : [];
  }) : undefined;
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
    formResponses,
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
        paid_at, notes, consultation_type, location, doctor_slug, doctor_name, visit_type, created_at, form_responses
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name), phone = VALUES(phone), email = VALUES(email),
        age = VALUES(age), reason = VALUES(reason), appointment_date = VALUES(appointment_date),
        appointment_time = VALUES(appointment_time), message = VALUES(message),
        meet_link = VALUES(meet_link), status = VALUES(status), payment_status = VALUES(payment_status),
        amount = VALUES(amount), payment_method = VALUES(payment_method), payment_id = VALUES(payment_id),
        paid_at = VALUES(paid_at), notes = VALUES(notes), consultation_type = VALUES(consultation_type),
        location = VALUES(location), doctor_slug = VALUES(doctor_slug), doctor_name = VALUES(doctor_name),
        visit_type = VALUES(visit_type), form_responses = COALESCE(VALUES(form_responses), form_responses)`,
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
        appointment.formResponses ? JSON.stringify(appointment.formResponses) : null,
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
