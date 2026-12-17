import {
  clinicApiError,
  getClinicDataContext,
  getPrescriptionByAppointment,
  requireClinicFeature,
  hasClinicRole,
  listAppointments,
  listPatients,
  listPrescriptionsByPatient,
  savePrescription,
} from "@/lib/clinic-data";
import { bodyError, denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";
import { getClinicName } from "@/lib/clinic-auth";
import { createPrescriptionPdfBase64 } from "@/lib/prescription-pdf";
import { sendPrescriptionEmail } from "@/lib/msg91-email";
import { sendPrescriptionWhatsApp } from "@/lib/whatsapp-baileys";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRESCRIPTION_ROLES = ["admin", "doctor"] as const;

export async function GET(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "prescriptions_rx");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PRESCRIPTION_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const searchParams = new URL(request.url).searchParams;
    const appointmentId = searchParams.get("appointmentId") || "";
    if (appointmentId) {
      const appointments = await listAppointments(
        pool,
        session.role === "doctor" ? session.doctorSlug : undefined
      );
      if (
        session.role === "doctor" &&
        !appointments.some((appointment) => appointment.id === appointmentId)
      ) {
        return denied();
      }
      return Response.json({
        prescription: await getPrescriptionByAppointment(pool, appointmentId),
      });
    }

    const patientEmail = searchParams.get("patientEmail")?.trim().toLowerCase() || "";
    if (!patientEmail) return bodyError("appointmentId or patientEmail is required.");
    if (session.role === "doctor") {
      const patients = await listPatients(pool, session.doctorSlug);
      if (!patients.some((patient) => patient.email.toLowerCase() === patientEmail)) return denied();
    }
    return Response.json({
      prescriptions: await listPrescriptionsByPatient(pool, patientEmail),
    });
  } catch (error) {
    return clinicApiError(error, "load prescription");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "prescriptions_rx");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PRESCRIPTION_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const appointmentId =
      typeof parsed.body.appointmentId === "string" ? parsed.body.appointmentId : "";
    if (session.role === "doctor" && appointmentId) {
      const appointments = await listAppointments(pool, session.doctorSlug);
      if (!appointments.some((appointment) => appointment.id === appointmentId)) return denied();
    }
    if (session.role === "doctor" && !appointmentId) {
      const patientEmail =
        typeof parsed.body.patientEmail === "string" ? parsed.body.patientEmail.trim() : "";
      const patients = await listPatients(pool, session.doctorSlug);
      if (!patients.some((patient) => patient.email.toLowerCase() === patientEmail.toLowerCase())) {
        return denied();
      }
    }
    const sendWhatsApp = parsed.body.sendWhatsApp === true;
    const prescriptionInput = { ...parsed.body };
    delete prescriptionInput.sendWhatsApp;
    const prescription = await savePrescription(pool, prescriptionInput);
    let emailSent = false;
    let emailError: string | undefined;
    let whatsappSent = false;
    let whatsappError: string | undefined;
    const prescriptionPdfBase64 = createPrescriptionPdfBase64(prescription);
    if (prescription.patientEmail) {
      try {
        await sendPrescriptionEmail({
          patientEmail: prescription.patientEmail,
          patientName: prescription.patientName,
          clinicName: prescription.letterhead?.clinicName || await getClinicName(session.clinic),
          doctorName: prescription.doctorName || prescription.letterhead?.doctorName || session.name,
          date: prescription.date,
          diagnosis: prescription.diagnosis,
          prescriptionPdfBase64,
        });
        emailSent = true;
      } catch (error) {
        console.error(`[msg91-email] Prescription email failed for clinic ${session.clinic}`, error);
        emailError = error instanceof Error ? error.message : "MSG91 email failed.";
      }
    } else {
      emailError = "The prescription has no patient email address.";
    }
    if (sendWhatsApp) {
      if (!prescription.patientPhone) {
        whatsappError = "The prescription has no patient phone number.";
      } else {
        const whatsappFeatureDenied = await requireClinicFeature(session, "whatsapp_reminders");
        if (whatsappFeatureDenied) {
          whatsappError = "WhatsApp reminders are not enabled for this clinic plan.";
        } else {
          try {
            await sendPrescriptionWhatsApp({
              clinicId: session.clinic,
              pool,
              patientName: prescription.patientName,
              patientPhone: prescription.patientPhone,
              prescriptionPdfBase64,
              prescriptionDate: prescription.date,
            });
            whatsappSent = true;
          } catch (error) {
            console.error(`[whatsapp] Prescription PDF failed for clinic ${session.clinic}`, error);
            whatsappError = error instanceof Error ? error.message : "WhatsApp prescription send failed.";
          }
        }
      }
    }
    return Response.json({ prescription, emailSent, whatsappSent, ...(emailError ? { emailError } : {}), ...(sendWhatsApp && whatsappError ? { whatsappError } : {}) }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save prescription");
  }
}
