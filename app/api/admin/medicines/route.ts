import {
  clinicApiError,
  deleteMedicine,
  getClinicDataContext,
  hasClinicRole,
  listMedicines,
  saveMedicine,
  requireClinicFeature,
} from "@/lib/clinic-data";
import { bodyError, denied, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MEDICINE_ROLES = ["admin", "pharmacist"] as const;

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pharmacy_inventory", session.role === "pharmacist" ? ["pharmacist_role"] : []);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, MEDICINE_ROLES)) return denied();
    return Response.json({ medicines: await listMedicines(pool) });
  } catch (error) {
    return clinicApiError(error, "load medicines");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pharmacy_inventory", session.role === "pharmacist" ? ["pharmacist_role"] : []);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, MEDICINE_ROLES)) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    return Response.json({ medicine: await saveMedicine(pool, parsed.body) }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save medicine");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pharmacy_inventory", session.role === "pharmacist" ? ["pharmacist_role"] : []);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, MEDICINE_ROLES)) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (!(await listMedicines(pool)).some((medicine) => medicine.id === id)) {
      return Response.json({ error: "Medicine not found." }, { status: 404 });
    }
    return Response.json({ medicine: await saveMedicine(pool, parsed.body) });
  } catch (error) {
    return clinicApiError(error, "update medicine");
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "pharmacy_inventory", session.role === "pharmacist" ? ["pharmacist_role"] : []);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, MEDICINE_ROLES)) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (!id) return bodyError("An id is required.");
    const deleted = await deleteMedicine(pool, id);
    return deleted
      ? Response.json({ deleted: true })
      : Response.json({ error: "Medicine not found." }, { status: 404 });
  } catch (error) {
    return clinicApiError(error, "delete medicine");
  }
}
