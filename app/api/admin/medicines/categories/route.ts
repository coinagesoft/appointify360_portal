import {
  clinicApiError,
  deleteMedicineCategory,
  getClinicDataContext,
  hasClinicRole,
  listMedicineCategories,
  saveMedicineCategory,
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
    return Response.json({ categories: await listMedicineCategories(pool) });
  } catch (error) {
    return clinicApiError(error, "load medicine categories");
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
    return Response.json(
      { category: await saveMedicineCategory(pool, parsed.body) },
      { status: 201 }
    );
  } catch (error) {
    return clinicApiError(error, "save medicine category");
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
    return Response.json({
      category: await saveMedicineCategory(pool, parsed.body, true),
    });
  } catch (error) {
    return clinicApiError(error, "update medicine category");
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
    const deleted = await deleteMedicineCategory(pool, id);
    return deleted
      ? Response.json({ deleted: true })
      : Response.json({ error: "Medicine category not found." }, { status: 404 });
  } catch (error) {
    return clinicApiError(error, "delete medicine category");
  }
}
