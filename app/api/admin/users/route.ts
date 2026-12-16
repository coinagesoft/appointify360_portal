import { NextResponse } from "next/server";
import { getClinicDataContext } from "@/lib/clinic-data";
import { clientIdFromManagedClinicSessionId } from "@/lib/super-admin-db";
import { listManagedClinicUsers } from "@/lib/managed-clinic-users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { session } = await getClinicDataContext();
    if (session.role !== "admin") return NextResponse.json({ error: "Only clinic admins can manage clinic users." }, { status: 403 });
    const clientId = clientIdFromManagedClinicSessionId(session.clinic);
    if (!clientId) return NextResponse.json({ error: "Staff management is available for managed clinics only." }, { status: 403 });
    return NextResponse.json(await listManagedClinicUsers(clientId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[clinic-users] List users failed", error);
    return NextResponse.json({ error: "Could not load clinic users." }, { status: 503 });
  }
}

export async function POST() {
  return NextResponse.json({ error: "Clinic admins must submit staff requests for Super Admin approval." }, { status: 403 });
}
