import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { readSuperAdminState, writeSuperAdminState } from "@/lib/super-admin-db";
import { EXISTING_FEATURES, type ClientTenant, type DynamicPlan } from "@/lib/super-admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validState(value: unknown): value is { plans: DynamicPlan[]; clients: ClientTenant[]; bootstrap?: boolean } {
  if (!value || typeof value !== "object") return false;
  const state = value as Record<string, unknown>;
  const validFeatures = new Set(EXISTING_FEATURES.map((feature) => feature.key));
  return Array.isArray(state.plans) && state.plans.every((p) => p && typeof p === "object" && typeof (p as DynamicPlan).id === "string" && Array.isArray((p as DynamicPlan).features) && (p as DynamicPlan).features.every((feature) => validFeatures.has(feature)))
    && Array.isArray(state.clients) && state.clients.every((c) => {
      if (!c || typeof c !== "object") return false;
      const client = c as ClientTenant;
      if (typeof client.id !== "string" || typeof client.clinicName !== "string" || !client.database || typeof client.database.dbName !== "string") return false;
      if (!["Active", "Trial", "Pending", "Suspended"].includes(client.status)) return false;
      if (client.subscription) {
        const sub = client.subscription;
        if (!["trial", "active", "past_due", "cancelled"].includes(sub.state) ||
          !["paid", "pending", "overdue"].includes(sub.paymentStatus) ||
          !Number.isInteger(sub.gracePeriodDays) || sub.gracePeriodDays < 0 || sub.gracePeriodDays > 90 ||
          (sub.trialEndsAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(sub.trialEndsAt)) ||
          (sub.periodEndsAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(sub.periodEndsAt))) return false;
      }
      if (client.portalConfig) {
        const config = client.portalConfig;
        if ((config.brandName !== undefined && typeof config.brandName !== "string") ||
          (config.logoUrl !== undefined && (typeof config.logoUrl !== "string" || config.logoUrl.length > 2000)) ||
          (config.primaryColor !== undefined && !/^#[0-9a-f]{6}$/i.test(config.primaryColor)) ||
          (config.bookingEnabled !== undefined && typeof config.bookingEnabled !== "boolean") ||
          (config.defaultFee !== undefined && (!Number.isFinite(config.defaultFee) || config.defaultFee < 0))) return false;
      }
      const overrides = client.featureOverrides;
      return !overrides || (Array.isArray(overrides.enabled) && Array.isArray(overrides.disabled)
        && [...overrides.enabled, ...overrides.disabled].every((feature) => validFeatures.has(feature)));
    });
}

export async function GET() {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try { return NextResponse.json(await readSuperAdminState(), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    console.error("Super Admin database read failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Could not load platform records. Check the platform database connection." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid state payload." }, { status: 400 }); }
  if (!validState(body)) return NextResponse.json({ error: "Invalid plans or client records." }, { status: 400 });
  try {
    const saved = await writeSuperAdminState(body.plans, body.clients, body.bootstrap === true);
    return NextResponse.json({ saved, ...(await readSuperAdminState()) });
  } catch (error) {
    console.error("Super Admin database write failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Could not save platform records to the central database." }, { status: 503 });
  }
}
