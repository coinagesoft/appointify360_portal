import {
  clinicApiError,
  deleteClinicStaff,
  getClinicDataContext,
  hasClinicRole,
  listClinicStaff,
  requireClinicFeature,
  saveClinicStaff,
} from "@/lib/clinic-data";
import { denied, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "staff_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    return Response.json({ staff: await listClinicStaff(pool) });
  } catch (error) {
    return clinicApiError(error, "load clinic staff");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "staff_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    return Response.json({ staffMember: await saveClinicStaff(pool, parsed.body) }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save clinic staff member");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "staff_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    if (typeof parsed.body.id !== "string" || !parsed.body.id) return Response.json({ error: "A staff member id is required." }, { status: 400 });
    return Response.json({ staffMember: await saveClinicStaff(pool, parsed.body) });
  } catch (error) {
    return clinicApiError(error, "update clinic staff member");
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "staff_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id.trim() : "";
    if (!id) return Response.json({ error: "A staff member id is required." }, { status: 400 });
    await deleteClinicStaff(pool, id);
    return Response.json({ deleted: true });
  } catch (error) {
    return clinicApiError(error, "delete clinic staff member");
  }
}
