import {
  clinicApiError,
  deleteClinicExpense,
  getClinicDataContext,
  hasClinicRole,
  listClinicExpenses,
  requireClinicFeature,
  saveClinicExpense,
} from "@/lib/clinic-data";
import { denied, readJsonObject } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "expense_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    return Response.json({ expenses: await listClinicExpenses(pool) });
  } catch (error) {
    return clinicApiError(error, "load clinic expenses");
  }
}

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "expense_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    return Response.json({ expense: await saveClinicExpense(pool, parsed.body, session.name) }, { status: 201 });
  } catch (error) {
    return clinicApiError(error, "save clinic expense");
  }
}

export async function PATCH(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "expense_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    if (typeof parsed.body.id !== "string" || !parsed.body.id) return Response.json({ error: "An expense id is required." }, { status: 400 });
    return Response.json({ expense: await saveClinicExpense(pool, parsed.body, session.name) });
  } catch (error) {
    return clinicApiError(error, "update clinic expense");
  }
}

export async function DELETE(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "expense_management");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const id = typeof parsed.body.id === "string" ? parsed.body.id : "";
    if (!id) return Response.json({ error: "An expense id is required." }, { status: 400 });
    await deleteClinicExpense(pool, id);
    return Response.json({ deleted: true });
  } catch (error) {
    return clinicApiError(error, "delete clinic expense");
  }
}
