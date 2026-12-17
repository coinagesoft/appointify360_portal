import {
  clinicApiError,
  deleteAppointment,
  getClinicDataContext,
  hasClinicRole,
  listAppointments,
  requireClinicFeature,
  saveAppointment,
} from "@/lib/clinic-data";
import { bodyError, denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";
import { getClinicName } from "@/lib/clinic-auth";
import { sendAppointmentConfirmationEmail } from "@/lib/msg91-email";
import { sendAppointmentSms } from "@/lib/msg91-sms";
import { sendAppointmentWhatsAppConfirmation } from "@/lib/whatsapp-baileys";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const APPOINTMENT_ROLES = ["admin", "doctor", "receptionist"] as const;

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, APPOINTMENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    return Response.json({
      appointments: await listAppointments(
        pool,
        session.role === "doctor" ? session.doctorSlug : undefined
      ),
    });
  } catch (error) {
    return clinicApiError(error, "load appointments");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, APPOINTMENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const appointment = await saveAppointment(pool, {
      ...parsed.body,
      doctorSlug: session.role === "doctor" ? session.doctorSlug : parsed.body.doctorSlug,
      doctorName: session.role === "doctor" ? session.name : parsed.body.doctorName,
    });
    let emailSent = false;
    let emailError: string | undefined;
    let smsSent = false;
    let smsError: string | undefined;
    let whatsappSent = false;
    let whatsappError: string | undefined;
    if (appointment.patientEmail) {
      try {
        await sendAppointmentConfirmationEmail({
          clinicName: await getClinicName(session.clinic),
          patientName: appointment.patientName,
          patientEmail: appointment.patientEmail,
          doctorName: appointment.doctorName,
          date: appointment.date,
          time: appointment.time,
          bookingId: appointment.id,
          address: appointment.location,
        });
        emailSent = true;
      } catch (error) {
        console.error(`[msg91-email] Appointment confirmation failed for clinic ${session.clinic}`, error);
        emailError = error instanceof Error ? error.message : "MSG91 email failed.";
      }
    } else {
      emailError = "The appointment has no patient email address.";
    }
    const whatsappFeatureDenied = await requireClinicFeature(session, "whatsapp_reminders");
    if (appointment.patientPhone) {
      try {
        await sendAppointmentSms({
          patientPhone: appointment.patientPhone,
          patientName: appointment.patientName,
          date: appointment.date,
          time: appointment.time,
          clinicId: session.clinic,
        });
        smsSent = true;
      } catch (error) {
        console.error(`[msg91-sms] Appointment SMS failed for clinic ${session.clinic}`, error);
        smsError = error instanceof Error ? error.message : "MSG91 SMS failed.";
      }
    } else {
      smsError = "The appointment has no patient phone number.";
    }
    if (appointment.patientPhone && !whatsappFeatureDenied) {
      try {
        await sendAppointmentWhatsAppConfirmation({
          clinicId: session.clinic,
          pool,
          clinicName: await getClinicName(session.clinic),
          patientName: appointment.patientName,
          patientPhone: appointment.patientPhone,
          doctorName: appointment.doctorName,
          date: appointment.date,
          time: appointment.time,
          location: appointment.location,
        });
        whatsappSent = true;
      } catch (error) {
        console.error(`[whatsapp] Appointment confirmation failed for clinic ${session.clinic}`, error);
        whatsappError = error instanceof Error ? error.message : "WhatsApp message failed.";
      }
    } else if (!appointment.patientPhone) {
      whatsappError = "The appointment has no patient phone number.";
    } else {
      whatsappError = "WhatsApp reminders are not enabled for this clinic plan.";
    }
    return Response.json({
      appointment,
      emailSent,
      smsSent,
      whatsappSent,
      ...(emailError ? { emailError } : {}),
      ...(smsError ? { smsError } : {}),
      ...(whatsappError ? { whatsappError } : {}),
    }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save appointment");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, APPOINTMENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const body = parsed.body;
    const id = typeof body.id === "string" ? body.id : "";
    const appointments = await listAppointments(
      pool,
      session.role === "doctor" ? session.doctorSlug : undefined
    );
    const existing = appointments.find((appointment) => appointment.id === id);
    if (!existing) return Response.json({ error: "Appointment not found." }, { status: 404 });
    if (session.role === "doctor" && existing.doctorSlug !== session.doctorSlug) return denied();
    const appointment = await saveAppointment(pool, {
      ...existing,
      ...body,
      id,
      doctorSlug: session.role === "doctor" ? session.doctorSlug : body.doctorSlug ?? existing.doctorSlug,
      doctorName: session.role === "doctor" ? session.name : body.doctorName ?? existing.doctorName,
    });
    return Response.json({ appointment });
  } catch (error) {
    return clinicApiError(error, "update appointment");
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, APPOINTMENT_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (!id) return bodyError("An id is required.");
    const appointments = await listAppointments(
      pool,
      session.role === "doctor" ? session.doctorSlug : undefined
    );
    if (!appointments.some((appointment) => appointment.id === id)) return denied();
    const deleted = await deleteAppointment(pool, id);
    return deleted
      ? Response.json({ deleted: true })
      : Response.json({ error: "Appointment not found." }, { status: 404 });
  } catch (error) {
    return clinicApiError(error, "delete appointment");
  }
}
