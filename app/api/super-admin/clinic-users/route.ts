import { NextResponse } from "next/server";
import { clinicAdminEmailExistsInConfiguredClinics } from "@/lib/clinic-auth";
import { createManagedClinicUser, deleteManagedClinicUser, listManagedClinicUsers, managedClinicUserEmailExists, resetManagedClinicUserPassword } from "@/lib/managed-clinic-users";
import { requireSuperAdmin } from "@/lib/super-admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const clientId = new URL(request.url).searchParams.get("clientId")?.trim();
  if (!clientId) return NextResponse.json({ error: "Choose a clinic." }, { status: 400 });
  try {
    return NextResponse.json(await listManagedClinicUsers(clientId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load clinic users.";
    const status = message === "Clinic database is not configured." ? 404 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid user details." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid user details." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (["clientId", "email", "name", "password", "role"].some((key) => typeof input[key] !== "string")) {
    return NextResponse.json({ error: "Complete all required user details." }, { status: 400 });
  }
  const email = String(input.email).trim().toLowerCase();
  try {
    if (await clinicAdminEmailExistsInConfiguredClinics(email) || await managedClinicUserEmailExists(email)) {
      return NextResponse.json({ error: "That email already belongs to a clinic user." }, { status: 409 });
    }
    const user = await createManagedClinicUser({
      clientId: String(input.clientId),
      email,
      name: String(input.name),
      password: String(input.password),
      role: String(input.role),
      title: typeof input.title === "string" ? input.title : "",
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create clinic user.";
    const status = /already belongs/.test(message) ? 409 : /Enter |Password must|Choose a valid|Users can only|assigned clinic plan/.test(message) ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid password reset request." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid password reset request." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (["clientId", "userId", "password"].some((key) => typeof input[key] !== "string")) {
    return NextResponse.json({ error: "Choose a clinic user and enter a new password." }, { status: 400 });
  }
  try {
    await resetManagedClinicUserPassword({ clientId: String(input.clientId), userId: String(input.userId), password: String(input.password) });
    return NextResponse.json({ updated: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not reset the clinic user password.";
    const status = /Password must|not found/.test(message) ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid user deletion request." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid user deletion request." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.clientId !== "string" || typeof input.userId !== "string") {
    return NextResponse.json({ error: "Choose a clinic and user to delete." }, { status: 400 });
  }
  try {
    await deleteManagedClinicUser({ clientId: input.clientId, userId: input.userId });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete clinic user.";
    const status = /not found|only active admin/.test(message) ? 409 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
