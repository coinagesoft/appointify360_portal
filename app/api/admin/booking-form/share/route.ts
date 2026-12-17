import { clinicApiError, getClinicDataContext, hasClinicRole, requireClinicFeature } from "@/lib/clinic-data";
import { denied, readJsonObject } from "@/lib/admin-api";
import { sendBookingFormWhatsApp } from "@/lib/whatsapp-baileys";
import { getClinicName } from "@/lib/clinic-auth";
import { clientIdFromManagedClinicSessionId } from "@/lib/super-admin-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const appointmentFeatureDenied = await requireClinicFeature(session, "appointments_queue", ["booking_form_builder"]);
    if (appointmentFeatureDenied) return appointmentFeatureDenied;
    const whatsappFeatureDenied = await requireClinicFeature(session, "whatsapp_reminders");
    if (whatsappFeatureDenied) return whatsappFeatureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const phone = typeof parsed.body.phone === "string" ? parsed.body.phone.trim() : "";
    if (!phone || !/^\+?[\d\s().-]{8,20}$/.test(phone)) return Response.json({ error: "Enter a valid WhatsApp number with country code." }, { status: 400 });
    const clientId = clientIdFromManagedClinicSessionId(session.clinic) || session.clinic;
    const formUrl = new URL(`/book/${encodeURIComponent(clientId)}`, request.url).toString();
    await sendBookingFormWhatsApp({ clinicId: session.clinic, pool, clinicName: await getClinicName(session.clinic), phone, formUrl });
    return Response.json({ sent: true });
  } catch (error) {
    return clinicApiError(error, "share booking form on WhatsApp");
  }
}
