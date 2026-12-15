import { NextResponse } from "next/server";
import { readPublicPlans } from "@/lib/super-admin-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try { return NextResponse.json({ plans: await readPublicPlans() }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    console.error("Public plans read failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Plans are temporarily unavailable." }, { status: 503 });
  }
}
