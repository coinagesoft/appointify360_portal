import { NextResponse } from "next/server";
import { getClinicDataContext } from "@/lib/clinic-data";
import { getClinicName } from "@/lib/clinic-auth";
import { clientIdFromManagedClinicSessionId, createClinicUserRequest, readSuperAdminState, recordSuperAdminAudit } from "@/lib/super-admin-db";
import { getClientFeatureKeys } from "@/lib/super-admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(value: string) { return value.toLowerCase().replace(/[^a-z0-9]/g, ""); }

export async function POST(request: Request) {
  try {
    const { session } = await getClinicDataContext();
    if (session.role !== "admin") return NextResponse.json({ error: "Only clinic admins can request staff accounts." }, { status: 403 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid user request." }, { status: 400 }); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid user request." }, { status: 400 });
    const input = body as Record<string, unknown>;
    if (["name", "email", "role"].some((key) => typeof input[key] !== "string")) return NextResponse.json({ error: "Enter the requested user's name, email, and role." }, { status: 400 });

    const state = await readSuperAdminState();
    const managedClientId = clientIdFromManagedClinicSessionId(session.clinic);
    const clinicName = await getClinicName(session.clinic);
    const client = state.clients.find((item) => managedClientId
      ? item.id.toLowerCase() === managedClientId.toLowerCase()
      : normalize(item.clinicName) === normalize(clinicName) || normalize(item.subdomain) === normalize(session.clinic));
    if (!client) return NextResponse.json({ error: "This clinic is not registered in Super Admin." }, { status: 403 });
    const plan = state.plans.find((item) => item.id === client.planId);
    const features = getClientFeatureKeys(client, plan);
    if (!features.includes("multi_doctor")) return NextResponse.json({ error: "Staff requests are available only on a multi-doctor plan." }, { status: 403 });
    if (client.status !== "Active" && client.status !== "Trial") return NextResponse.json({ error: "This clinic cannot request users while its account is inactive." }, { status: 403 });

    const name = String(input.name).trim();
    const email = String(input.email).trim().toLowerCase();
    const role = String(input.role).trim().toLowerCase();
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!name || name.length > 255) return NextResponse.json({ error: "Enter a name up to 255 characters." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (!["doctor", "receptionist", "pharmacist"].includes(role)) return NextResponse.json({ error: "Choose a valid clinic staff role." }, { status: 400 });
    if (role === "pharmacist" && !features.includes("pharmacist_role")) return NextResponse.json({ error: "The Pharmacist Role feature is not enabled for this clinic." }, { status: 403 });

    const id = await createClinicUserRequest({ clientId: client.id, requestedBy: session.email, name, email, role, title });
    await recordSuperAdminAudit({ clientId: client.id, actor: session.email, action: "user.requested", summary: `${role} account requested for ${email}`, details: { requestId: id } }).catch((error) => console.error("Could not record user request:", error));
    return NextResponse.json({ request: { id, clientId: client.id, status: "pending" } }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not submit the staff request.";
    if (/already awaiting review/.test(message)) return NextResponse.json({ error: message }, { status: 409 });
    console.error("[clinic-user-requests] Create request failed", error);
    return NextResponse.json({ error: "Could not submit the staff request." }, { status: 503 });
  }
}
