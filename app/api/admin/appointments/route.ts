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
    return Response.json({ appointment }, { status: 201 });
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
