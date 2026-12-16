import {
  clinicApiError,
  getClinicDataContext,
  hasClinicRole,
  listPathologySamples,
  savePathologySample,
  requireClinicFeature,
} from "@/lib/clinic-data";
import { denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PATHOLOGY_ROLES = ["admin", "doctor"] as const;

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pathology_workflow");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATHOLOGY_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    return Response.json({
      samples: await listPathologySamples(
        pool,
        session.role === "doctor" ? session.name : undefined
      ),
    });
  } catch (error) {
    return clinicApiError(error, "load pathology samples");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pathology_workflow");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATHOLOGY_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const sample = await savePathologySample(pool, {
      ...parsed.body,
      orderedByDoctor: session.role === "doctor" ? session.name : parsed.body.orderedByDoctor,
    });
    return Response.json({ sample }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save pathology sample");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pathology_workflow");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, PATHOLOGY_ROLES)) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (
      session.role === "doctor" &&
      !(await listPathologySamples(pool, session.name)).some((sample) => sample.id === id)
    ) {
      return denied();
    }
    return Response.json({
      sample: await savePathologySample(pool, parsed.body),
    });
  } catch (error) {
    return clinicApiError(error, "update pathology sample");
  }
}
