import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { readSuperAdminAudit } from "@/lib/super-admin-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const query = new URL(request.url).searchParams;
  const clientId = query.get("clientId")?.trim() || undefined;
  try {
    return NextResponse.json({ logs: await readSuperAdminAudit({ clientId, limit: Number(query.get("limit")) || 100 }) }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Could not load Super Admin activity." }, { status: 503 });
  }
}
