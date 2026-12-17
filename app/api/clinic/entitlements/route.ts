import { NextResponse } from "next/server";
import { ClinicUnauthenticatedError, requireClinicDatabase, getClinicName, getConfiguredClinicDatabaseIdentity } from "@/lib/clinic-auth";
import { readSuperAdminState } from "@/lib/super-admin-db";
import { getClientFeatureKeys } from "@/lib/super-admin-store";
import { clientIdFromManagedClinicSessionId } from "@/lib/super-admin-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export async function GET() {
  try {
    const { session } = await requireClinicDatabase();
    const state = await readSuperAdminState();
    const managedClientId = clientIdFromManagedClinicSessionId(session.clinic);
    const clinicName = managedClientId ? null : await getClinicName(session.clinic);
    const databaseIdentity = managedClientId ? null : getConfiguredClinicDatabaseIdentity(session.clinic);
    const client = managedClientId
      ? state.clients.find((item) => item.id.toLowerCase() === managedClientId.toLowerCase())
      : (databaseIdentity && state.clients.find((item) =>
          item.database.dbHost.trim().toLowerCase() === databaseIdentity.host &&
          Number(item.database.dbPort || "3306") === databaseIdentity.port &&
          item.database.dbName.trim().toLowerCase() === databaseIdentity.database
        )) || state.clients.find((item) => normalize(item.clinicName) === normalize(clinicName || ""));
    const resolvedClient = client || (!managedClientId && clinicName
      ? state.clients.find((item) => {
          const clinicKey = normalize(clinicName);
          const subdomainKey = normalize(item.subdomain || "");
          return subdomainKey.length >= 5 && (clinicKey.includes(subdomainKey) || subdomainKey.includes(clinicKey));
        })
      : undefined);
    if (!resolvedClient) return NextResponse.json({ error: "No platform plan is assigned to this clinic." }, { status: 404 });
    const assignedPlan = state.plans.find((item) => item.id === resolvedClient.planId);
    if (!assignedPlan) return NextResponse.json({ error: "The assigned clinic plan is unavailable." }, { status: 404 });
    const plan = { ...assignedPlan, features: getClientFeatureKeys(resolvedClient, assignedPlan) };
    return NextResponse.json({ plans: state.plans, client: resolvedClient, plan }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ClinicUnauthenticatedError) return NextResponse.json({ error: "Clinic sign-in required." }, { status: 401 });
    console.error("Clinic plan lookup failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Could not load the clinic plan." }, { status: 503 });
  }
}
