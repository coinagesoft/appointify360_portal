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
    return Response.json(
      { prescription: await savePrescription(pool, parsed.body) },
      { status: 201 }
    );
  } catch (error) {
    return clinicApiError(error, "save prescription");
  }
}
