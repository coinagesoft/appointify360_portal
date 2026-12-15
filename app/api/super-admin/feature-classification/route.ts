import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { readSuperAdminState, writeCoreFeatureKeys } from "@/lib/super-admin-db";
import { EXISTING_FEATURES, type ExistingFeatureKey } from "@/lib/super-admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  if (!await requireSuperAdmin()) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid feature classification." }, { status: 400 }); }
  if (!body || typeof body !== "object" || !Array.isArray((body as Record<string, unknown>).coreFeatureKeys)) {
    return NextResponse.json({ error: "Provide the features marked as Core Practice." }, { status: 400 });
  }
  const keys = (body as { coreFeatureKeys: unknown[] }).coreFeatureKeys;
  const validKeys = new Set(EXISTING_FEATURES.map((feature) => feature.key));
  if (keys.some((key) => typeof key !== "string" || !validKeys.has(key as ExistingFeatureKey)) || new Set(keys).size !== keys.length) {
    return NextResponse.json({ error: "The feature classification contains an unknown or duplicate feature." }, { status: 400 });
  }
  try {
    await writeCoreFeatureKeys(keys as ExistingFeatureKey[]);
    return NextResponse.json({ coreFeatureKeys: (await readSuperAdminState()).coreFeatureKeys });
  } catch (error) {
    console.error("Super Admin feature classification write failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Could not save feature classifications." }, { status: 503 });
  }
}
