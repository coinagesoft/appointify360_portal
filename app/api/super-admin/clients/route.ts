import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { clinicAdminEmailExistsInConfiguredClinics } from "@/lib/clinic-auth";
import { createPendingClient, readSuperAdminState, removeManagedClientRecord, recordSuperAdminAudit } from "@/lib/super-admin-db";
import { provisionClinicAdminUser } from "@/lib/managed-clinic-provisioning";
import type { ClientTenant } from "@/lib/super-admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validCreateRequest(value: unknown): value is { client: ClientTenant; clinicAdminPassword: string } {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  const client = body.client as ClientTenant | undefined;
  return Boolean(
    client && typeof client === "object" &&
    typeof client.id === "string" && typeof client.clinicName === "string" &&
    typeof client.doctorName === "string" && typeof client.email === "string" &&
    typeof client.planId === "string" && typeof client.subdomain === "string" &&
    client.database && client.database.dbEngine === "MySQL 8.0 (Isolated Schema)" &&
    typeof client.database.dbHost === "string" && typeof client.database.dbName === "string" &&
    typeof client.database.dbUsername === "string" && typeof client.database.dbPassword === "string" &&
    typeof body.clinicAdminPassword === "string" && body.clinicAdminPassword.length >= 8 && body.clinicAdminPassword.length <= 1024
  );
}

export async function POST(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid client creation request." }, { status: 400 }); }
  if (!validCreateRequest(body)) return NextResponse.json({ error: "Complete the clinic, admin login, and MySQL database details." }, { status: 400 });

  const client: ClientTenant = { ...body.client, email: body.client.email.trim().toLowerCase() };
  if (await clinicAdminEmailExistsInConfiguredClinics(client.email)) {
    return NextResponse.json({ error: "That login email already belongs to a configured clinic user." }, { status: 409 });
  }
  const state = await readSuperAdminState().catch(() => null);
  if (!state) return NextResponse.json({ error: "Could not connect to the platform database." }, { status: 503 });
  if (!state.plans.some((plan) => plan.id === client.planId)) return NextResponse.json({ error: "Choose a valid clinic plan." }, { status: 400 });

  let recordCreated = false;
  try {
    await createPendingClient(client);
    recordCreated = true;
    await provisionClinicAdminUser(client, body.clinicAdminPassword);
    await recordSuperAdminAudit({ clientId: client.id, action: "client.provisioned", summary: "Provisioned clinic and initial admin for " + client.clinicName }).catch((error) => console.error("Could not record client provisioning:", error));
    const created = (await readSuperAdminState()).clients.find((item) => item.id === client.id);
    return NextResponse.json({ created: true, client: created }, { status: 201 });
  } catch (error) {
    if (recordCreated) {
      try { await removeManagedClientRecord(client.id); } catch (cleanupError) {
        console.error("Could not roll back the new platform client record:", cleanupError instanceof Error ? cleanupError.message : "Unknown error");
      }
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message === "This clinic subdomain is already registered.") return NextResponse.json({ error: message }, { status: 409 });
    if (message === "That login email already has an account in the clinic database.") return NextResponse.json({ error: message }, { status: 409 });
    if (message === "That clinic admin email is already assigned to a client.") return NextResponse.json({ error: message }, { status: 409 });
    console.error("Super Admin client onboarding failed:", message);
    return NextResponse.json({ error: message.startsWith("Database name") || message.startsWith("Enter ") || message.startsWith("The clinic") || message.startsWith("New clinic") ? message : "Could not create the clinic database user. Verify the host, username, database password, and database permissions." }, { status: 400 });
  }
}
