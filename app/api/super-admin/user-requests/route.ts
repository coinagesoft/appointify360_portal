import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { clinicAdminEmailExistsInConfiguredClinics, configuredClinicIdForClient, createConfiguredClinicUser } from "@/lib/clinic-auth";
import { createManagedClinicUser, managedClinicUserEmailExists } from "@/lib/managed-clinic-users";
import {
  claimClinicUserRequest,
  getManagedClientDatabaseById,
  readClinicUserRequests,
  readSuperAdminState,
  recordSuperAdminAudit,
  rejectClinicUserRequest,
  releaseClinicUserRequest,
  resolveClinicUserRequest,
} from "@/lib/super-admin-db";
import { requireSuperAdmin } from "@/lib/super-admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try { return NextResponse.json({ requests: await readClinicUserRequests("pending") }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    console.error("[super-admin] Could not load clinic user requests", error);
    return NextResponse.json({ error: "Could not load clinic user requests." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request decision." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request decision." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.requestId !== "string" || !["approve", "reject"].includes(String(input.decision))) {
    return NextResponse.json({ error: "Choose a pending request and approve or reject it." }, { status: 400 });
  }
  if (input.decision === "reject") {
    const rejected = await rejectClinicUserRequest(input.requestId);
    if (!rejected) return NextResponse.json({ error: "This request is no longer pending." }, { status: 409 });
    await recordSuperAdminAudit({ action: "user.request_rejected", summary: "Rejected clinic staff request", details: { requestId: input.requestId } }).catch((error) => console.error("Could not record request rejection:", error));
    return NextResponse.json({ rejected: true });
  }

  const userRequest = await claimClinicUserRequest(input.requestId);
  if (!userRequest) return NextResponse.json({ error: "This request is no longer pending." }, { status: 409 });
  try {
    if (await clinicAdminEmailExistsInConfiguredClinics(userRequest.email) || await managedClinicUserEmailExists(userRequest.email)) {
      throw new Error("That email already belongs to a clinic user. The request remains pending; reject it or resolve the duplicate first.");
    }
    const temporaryPassword = randomBytes(18).toString("base64url");
    const managed = await getManagedClientDatabaseById(userRequest.clientId);
    const user = managed
      ? await createManagedClinicUser({
          clientId: userRequest.clientId, email: userRequest.email, name: userRequest.name,
          password: temporaryPassword, role: userRequest.role, title: userRequest.title,
        }, { allowBeyondPlan: true })
      : await (async () => {
          const state = await readSuperAdminState();
          const client = state.clients.find((item) => item.id.toLowerCase() === userRequest.clientId.toLowerCase());
          const clinic = client && configuredClinicIdForClient(client.clinicName, client.subdomain);
          if (!clinic) throw new Error("This clinic has no configured database for user provisioning.");
          return createConfiguredClinicUser({ clinic, email: userRequest.email, name: userRequest.name, password: temporaryPassword, role: userRequest.role, title: userRequest.title });
        })();
    if (!await resolveClinicUserRequest(userRequest.id, "approved", user.id)) throw new Error("The user was created, but the request could not be marked approved. Contact support before retrying.");
    await recordSuperAdminAudit({ clientId: userRequest.clientId, action: "user.request_approved", summary: `Approved ${userRequest.role} account request for ${userRequest.email}`, details: { requestId: userRequest.id, userId: user.id } }).catch((error) => console.error("Could not record request approval:", error));
    return NextResponse.json({ approved: true, user, temporaryPassword });
  } catch (error) {
    await releaseClinicUserRequest(userRequest.id).catch(() => undefined);
    const message = error instanceof Error ? error.message : "Could not approve this request.";
    console.error("[super-admin] Could not approve clinic user request", error);
    const status = /already belongs/.test(message) ? 409 : /Enter |valid email|Choose a valid|Password must/.test(message) ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
