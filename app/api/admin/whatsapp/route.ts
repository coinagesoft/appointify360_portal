import { clinicApiError, getClinicDataContext, hasClinicRole, requireClinicFeature } from "@/lib/clinic-data";
import { denied } from "@/lib/admin-api";
import { disconnectClinicWhatsApp, getClinicWhatsAppStatus } from "@/lib/whatsapp-baileys";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ADMIN_ROLES = ["admin"] as const;
const NO_STORE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "whatsapp_reminders");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ADMIN_ROLES)) return denied();
    return Response.json(await getClinicWhatsAppStatus(session.clinic, pool), { headers: NO_STORE });
  } catch (error) {
    return clinicApiError(error, "load WhatsApp connection");
  }
}

export async function DELETE() {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "whatsapp_reminders");
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ADMIN_ROLES)) return denied();
    return Response.json(await disconnectClinicWhatsApp(session.clinic, pool), { headers: NO_STORE });
  } catch (error) {
    return clinicApiError(error, "disconnect WhatsApp");
  }
}
