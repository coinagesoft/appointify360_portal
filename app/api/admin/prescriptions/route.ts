import {
  clinicApiError,
  getClinicDataContext,
  getPrescriptionByAppointment,
  hasClinicRole,
  listAppointments,
  savePrescription,
} from "@/lib/clinic-data";
import { bodyError, denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRESCRIPTION_ROLES = ["admin", "doctor"] as const;

export async function GET(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    if (!hasClinicRole(session.role, PRESCRIPTION_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const appointmentId = new URL(request.url).searchParams.get("appointmentId") || "";
    if (!appointmentId) return bodyError("appointmentId is required.");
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
  } catch (error) {
    return clinicApiError(error, "load prescription");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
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
    return Response.json(
      { prescription: await savePrescription(pool, parsed.body) },
      { status: 201 }
    );
  } catch (error) {
    return clinicApiError(error, "save prescription");
  }
}
