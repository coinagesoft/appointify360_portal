import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createPendingClient, readPublicPlans } from "@/lib/super-admin-db";
import { provisionSeparateClientDatabase, type ClientTenant } from "@/lib/super-admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid registration request." }, { status: 400 }); }
  const form = body as Record<string, unknown>;
  const required = ["clinic", "doctor", "specialty", "phone", "email", "city", "subdomain", "planId"];
  if (!form || required.some((key) => typeof form[key] !== "string" || !(form[key] as string).trim())) return NextResponse.json({ error: "Complete all required clinic details." }, { status: 400 });
  const subdomain = String(form.subdomain).trim().toLowerCase();
  if (!/^[a-z0-9]+$/.test(subdomain)) return NextResponse.json({ error: "Use letters and numbers for the clinic subdomain." }, { status: 400 });
  try {
    const plans = await readPublicPlans();
    const plan = plans.find((item) => item.id === form.planId);
    if (!plan) return NextResponse.json({ error: "That plan is no longer available." }, { status: 400 });
    const id = `CLT-${randomUUID()}`;
    const newClient: ClientTenant = {
      id,
      clinicName: String(form.clinic).trim(), doctorName: String(form.doctor).trim(), specialty: String(form.specialty).trim(),
      email: String(form.email).trim().toLowerCase(), phone: String(form.phone).trim(), city: String(form.city).trim(),
      subdomain, customDomain: typeof form.domain === "string" && form.domain.trim() ? form.domain.trim() : undefined,
      planId: plan.id, status: "Pending", createdAt: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
      database: provisionSeparateClientDatabase(id, subdomain, "MySQL 8.0 (Isolated Schema)"),
    };
    await createPendingClient(newClient);
    return NextResponse.json({ registered: true, client: newClient, plan }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "This clinic subdomain is already registered.") {
      return NextResponse.json({ error: "That clinic address is already registered." }, { status: 409 });
    }
    console.error("Portal registration failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Registration is temporarily unavailable." }, { status: 503 });
  }
}
