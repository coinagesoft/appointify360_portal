import {
  clinicApiError,
  getClinicDataContext,
  hasClinicRole,
  listClinicDoctors,
} from "@/lib/clinic-data";
import { denied, doctorNotLinked } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    if (!hasClinicRole(session.role, ["admin", "doctor"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    return Response.json({
      doctors: await listClinicDoctors(
        pool,
        session.role === "doctor" ? session.doctorSlug : undefined
      ),
    });
  } catch (error) {
    return clinicApiError(error, "load doctors");
  }
}
