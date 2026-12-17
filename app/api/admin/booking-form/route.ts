import { clinicApiError, getClinicBookingForm, getClinicDataContext, hasClinicRole, requireClinicFeature, saveClinicBookingForm } from "@/lib/clinic-data";
import { BOOKING_FIELD_TYPES, type BookingFieldType } from "@/lib/booking-form";
import { denied, readJsonObject } from "@/lib/admin-api";
import { getClinicName } from "@/lib/clinic-auth";
import { clientIdFromManagedClinicSessionId } from "@/lib/super-admin-db";
import QRCode from "qrcode";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue", ["booking_form_builder"]);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const clinicId = clientIdFromManagedClinicSessionId(session.clinic) || session.clinic;
    const formUrl = new URL(`/book/${encodeURIComponent(clinicId)}`, request.url).toString();
    const [form, clinicName, qrDataUrl] = await Promise.all([
      getClinicBookingForm(pool),
      getClinicName(session.clinic),
      QRCode.toDataURL(formUrl, { width: 260, margin: 2, errorCorrectionLevel: "M" }),
    ]);
    return Response.json({ form, clinicId, clinicName, formUrl, qrDataUrl });
  } catch (error) {
    return clinicApiError(error, "load public booking form");
  }
}

export async function PUT(request: Request) {
  try {
    const { session, pool } = await getClinicDataContext();
    const featureDenied = await requireClinicFeature(session, "appointments_queue", ["booking_form_builder"]);
    if (featureDenied) return featureDenied;
    if (!hasClinicRole(session.role, ["admin"])) return denied();
    const parsed = await readJsonObject(request);
    if ("response" in parsed) return parsed.response;
    const value = parsed.body.form;
    if (!value || typeof value !== "object" || Array.isArray(value)) return Response.json({ error: "Booking form settings are invalid." }, { status: 400 });
    const rawFields = (value as Record<string, unknown>).fields;
    if (!Array.isArray(rawFields) || rawFields.length > 12) return Response.json({ error: "Add up to 12 custom fields." }, { status: 400 });
    for (const raw of rawFields) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return Response.json({ error: "A custom field is invalid." }, { status: 400 });
      const field = raw as Record<string, unknown>;
      if (typeof field.label !== "string" || !field.label.trim() || field.label.trim().length > 80 || !BOOKING_FIELD_TYPES.includes(field.type as BookingFieldType)) {
        return Response.json({ error: "Each custom field needs a label and valid field type." }, { status: 400 });
      }
      if (field.type === "select" && (!Array.isArray(field.options) || field.options.length === 0 || field.options.length > 20 || field.options.some((option) => typeof option !== "string" || !option.trim() || option.length > 80))) {
        return Response.json({ error: "Dropdown fields need between 1 and 20 options." }, { status: 400 });
      }
    }
    return Response.json({ form: await saveClinicBookingForm(pool, value) });
  } catch (error) {
    return clinicApiError(error, "save public booking form");
  }
}
