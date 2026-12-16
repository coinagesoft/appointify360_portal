import {
  clinicApiError,
  deleteAvailabilityOverride,
  getClinicDataContext,
  hasClinicRole,
  listAvailabilityOverrides,
  saveAvailabilityOverride,
  requireClinicFeature,
} from "@/lib/clinic-data";
import { denied, doctorNotLinked, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "availability_leave");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin", "doctor", "receptionist"])) {
      return denied("You do not have permission to view availability.");
    }
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const requestedSlug = new URL(request.url).searchParams.get("doctorSlug") || undefined;
    const doctorSlug = session.role === "doctor" ? session.doctorSlug : requestedSlug;
    return Response.json({
      overrides: await listAvailabilityOverrides(pool, doctorSlug),
    });
  } catch (error) {
    return clinicApiError(error, "load availability overrides");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "availability_leave");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin", "doctor"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const input = parsed.body;
    const override = await saveAvailabilityOverride(pool, {
      ...input,
      doctorSlug:
        session.role === "doctor"
          ? session.doctorSlug
          : typeof input.doctorSlug === "string"
            ? input.doctorSlug
            : undefined,
    });
    return Response.json({ override }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save availability override");
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "availability_leave");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin", "doctor"])) return denied();
    if (session.role === "doctor" && !session.doctorSlug) return doctorNotLinked();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id =
      "id" in parsed.body
        ? String(parsed.body.id || "")
        : "";
    if (!id) return Response.json({ error: "An override id is required." }, { status: 400 });
    const override = (await listAvailabilityOverrides(
      pool,
      session.role === "doctor" ? session.doctorSlug : undefined
    )).find((item) => item.id === id);
    if (!override) return Response.json({ error: "Availability override not found." }, { status: 404 });
    await deleteAvailabilityOverride(pool, id);
    return Response.json({ deleted: true });
  } catch (error) {
    return clinicApiError(error, "delete availability override");
  }
}
