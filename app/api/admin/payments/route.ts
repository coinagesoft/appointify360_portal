import {
  calculateRevenue,
  clinicApiError,
  getClinicDataContext,
  hasClinicRole,
  listAppointments,
} from "@/lib/clinic-data";
import { denied, doctorNotLinked } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    if (!hasClinicRole(session.role, ["admin", "doctor"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const appointments = await listAppointments(
      pool,
      session.role === "doctor" ? session.doctorSlug : undefined
    );
    return Response.json({
      appointments,
      revenueSummary: calculateRevenue(appointments),
    });
  } catch (error) {
    return clinicApiError(error, "load payments and revenue");
  }
}
