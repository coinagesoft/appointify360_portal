import { clinicApiError } from "@/lib/clinic-data";
import { requireClinicDatabase } from "@/lib/clinic-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { session } = await requireClinicDatabase();
    return Response.json({
      clinic: session.clinic,
      user: {
        name: session.name,
        role: session.role,
        doctorSlug: session.doctorSlug || null,
      },
    });
  } catch (error) {
    return clinicApiError(error, "load clinic context");
  }
}
