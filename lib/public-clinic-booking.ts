import "server-only";

import { randomUUID } from "node:crypto";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { createConfiguredClinicPoolForPublicBooking, getClinicName, getConfiguredClinicDatabaseIdentity, getManagedClinicPoolByClientId } from "@/lib/clinic-auth";
import { getManagedClientDatabaseById, readSuperAdminState } from "@/lib/super-admin-db";
import { initializeSchema } from "@/lib/clinic-data/schema";
import { getClinicBookingForm, getClinicSettings, listAvailabilityOverrides, listAppointments, listClinicDoctors, saveAppointment } from "@/lib/clinic-data";
import { DEFAULT_DYNAMIC_PLANS, getClientFeatureKeys, type ClientTenant } from "@/lib/super-admin-store";
import { isClientSubscriptionAccessible } from "@/lib/clinic-plan-access";
import { sendBookingConfirmationEmail } from "@/lib/msg91-email";
import { sendAppointmentSms } from "@/lib/msg91-sms";
import { sendAppointmentWhatsAppConfirmation } from "@/lib/whatsapp-baileys";

export class PublicBookingError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function clinicPlan(clientId: string) {
  const state = await readSuperAdminState();
  let client = state.clients.find((item) => item.id.toLowerCase() === clientId.toLowerCase())
    || state.clients.find((item) => item.subdomain?.toLowerCase() === clientId.toLowerCase());
  if (!client && getConfiguredClinicDatabaseIdentity(clientId)) {
    // Resolve locally configured clinics such as `gastroworld` as public tenants too.
    const identity = getConfiguredClinicDatabaseIdentity(clientId);
    const fallbackPlan = state.plans.find((item) => item.name.toLowerCase() === "solo") || DEFAULT_DYNAMIC_PLANS[0];
    client = {
      id: clientId,
      clinicName: await getClinicName(clientId),
      doctorName: "Clinic Doctor",
      specialty: "",
      email: "",
      phone: "",
      city: "",
      subdomain: clientId,
      planId: fallbackPlan.id,
      status: "Active",
      createdAt: "",
      database: {
        dbName: identity?.database || "",
        dbEngine: "MySQL 8.0 (Isolated Schema)",
        dbHost: identity?.host || "",
        dbPort: String(identity?.port || 3306),
        dbUsername: "",
        dbPasswordMasked: "",
        isolationMode: "Separate Isolated Database",
        tablesProvisioned: [],
        storageUsedMb: 0,
        provisionedAt: "",
        localDataNamespace: clientId,
      },
    } satisfies ClientTenant;
  }
  if (!client) throw new PublicBookingError("Clinic was not found or online booking is unavailable.", 404);
  if (!isClientSubscriptionAccessible(client)) throw new PublicBookingError("This clinic is not accepting appointments.", 404);
  const plan = state.plans.find((item) => item.id === client.planId);
  const features = getClientFeatureKeys(client, plan);
  if (!features.includes("appointments_queue") || client.portalConfig?.bookingEnabled === false) {
    throw new PublicBookingError("Online appointment booking is unavailable for this clinic.", 404);
  }
  return {
    client,
    plan,
    multiDoctor: features.includes("multi_doctor"),
    perDoctorSchedule: features.includes("per_doctor_schedule"),
    onlineConsultation: features.includes("online_consultation"),
    whatsappReminders: features.includes("whatsapp_reminders"),
  };
}

async function clinicPool(clientId: string): Promise<Pool> {
  const configuredPool = createConfiguredClinicPoolForPublicBooking(clientId);
  if (configuredPool) {
    try { await initializeSchema(configuredPool); }
    catch (error) { await configuredPool.end(); throw error; }
    return configuredPool;
  }
  const managed = await getManagedClientDatabaseById(clientId);
  if (!managed || !managed.dbHost || !managed.dbName || !managed.dbUsername) {
    throw new PublicBookingError("Clinic was not found or online booking is unavailable.", 404);
  }
  if (!isClientSubscriptionAccessible(managed.client)) {
    throw new PublicBookingError("This clinic is not accepting appointments.", 404);
  }
  const pool = mysql.createPool({
    host: managed.dbHost, port: managed.dbPort, user: managed.dbUsername,
    password: managed.dbPassword, database: managed.dbName,
    waitForConnections: true, connectionLimit: 2, connectTimeout: 7000, charset: "utf8mb4",
  });
  try { await initializeSchema(pool); } catch (error) { await pool.end(); throw error; }
  return pool;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function clinicToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { date: values.year + "-" + values.month + "-" + values.day, time: values.hour + ":" + values.minute };
}

export async function getPublicBookingSlots(clientId: string, date: string, doctorSlug = "") {
  if (!validDate(date)) throw new PublicBookingError("Provide a valid date in YYYY-MM-DD format.", 400);
  if (date < clinicToday().date) throw new PublicBookingError("Choose today or a future date.", 400);
  const plan = await clinicPlan(clientId);
  const pool = await clinicPool(clientId);
  try {
    const doctors = await listClinicDoctors(pool);
    const today = clinicToday();
    const selectedDoctor = doctorSlug ? doctors.find((doctor) => doctor.slug === doctorSlug) : undefined;
    if (doctorSlug && !selectedDoctor) throw new PublicBookingError("Choose a doctor registered with this clinic.", 400);
    const eligibleDoctors = selectedDoctor
      ? [selectedDoctor]
      : plan.multiDoctor
        ? doctors
        : doctors.slice(0, 1);
    const schedulableDoctors = eligibleDoctors.length ? eligibleDoctors : [undefined];
    const sharedSettings = plan.perDoctorSchedule ? undefined : await getClinicSettings(pool);
    const slotMap = new Map<string, { time: string; location: string; doctors: { slug: string; name: string }[] }>();
    let slotDuration = sharedSettings?.slotDuration || 45;

    for (const doctor of schedulableDoctors) {
      const slug = doctor?.slug || "";
      const [settings, overrides, appointments] = await Promise.all([
        sharedSettings || getClinicSettings(pool, plan.perDoctorSchedule ? slug || undefined : undefined),
        listAvailabilityOverrides(pool, slug || undefined),
        listAppointments(pool, slug || undefined),
      ]);
      slotDuration = settings.slotDuration;
      const day = settings.weekly[new Date(date + "T00:00:00").getDay()];
      if (!day || day.closed) continue;
      const dateOverrides = overrides.filter((item) => item.date === date);
      const busyTimes = new Set(appointments.filter((item) => item.date === date && item.status !== "cancelled").map((item) => item.time.slice(0, 5)));
      const step = settings.slotDuration + settings.bufferTime;
      for (const session of day.sessions) {
        const [sh, sm] = session.start.split(":").map(Number);
        const [eh, em] = session.end.split(":").map(Number);
        for (let minute = sh * 60 + sm; minute + settings.slotDuration <= eh * 60 + em; minute += step) {
          const time = String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
          if ((date === today.date && time <= today.time) || busyTimes.has(time)) continue;
          if (dateOverrides.some((override) => override.type === "full_day" || (override.blockedSlots as unknown[]).some((blocked) => typeof blocked === "string" && blocked.slice(0, 5) === time))) continue;
          const location = session.location || settings.locations[0] || "";
          const key = time + "|" + location;
          const entry = slotMap.get(key) || { time, location, doctors: [] };
          if (doctor) entry.doctors.push({ slug: doctor.slug, name: doctor.name });
          slotMap.set(key, entry);
        }
      }
    }
    const slots = Array.from(slotMap.values()).map((slot) => ({
      ...slot,
      ...(slot.doctors.length === 1 ? { doctorSlug: slot.doctors[0].slug, doctorName: slot.doctors[0].name } : {}),
    })).sort((a, b) => a.time.localeCompare(b.time) || a.location.localeCompare(b.location));
    return { clientId, date, doctorSlug: selectedDoctor?.slug || null, slotDuration, slots };
  } finally { await pool.end(); }
}

export async function getPublicBookingConfig(clientId: string) {
  const plan = await clinicPlan(clientId);
  const pool = await clinicPool(clientId);
  try {
    const bookingForm = await getClinicBookingForm(pool);
    const allDoctors = await listClinicDoctors(pool);
    const doctors = plan.multiDoctor
      ? allDoctors
      : allDoctors.slice(0, 1).length ? allDoctors.slice(0, 1) : [{ id: "primary", name: plan.client.doctorName, slug: "" }];
    const primarySlug = doctors[0]?.slug || "";
    const schedules = plan.perDoctorSchedule
      ? await Promise.all(doctors.map((doctor) => getClinicSettings(pool, doctor.slug || undefined)))
      : [await getClinicSettings(pool)];
    const locations = Array.from(new Set([
      ...schedules.flatMap((settings) => [
        ...settings.locations,
        ...settings.weekly.flatMap((day) => day.sessions.map((session) => session.location || "")),
      ]),
    ].map((location) => location.trim()).filter(Boolean)));
    return {
      clientId: plan.client.id,
      clinicName: plan.client.clinicName,
      branding: {
        brandName: plan.client.portalConfig?.brandName || plan.client.clinicName,
        logoUrl: plan.client.portalConfig?.logoUrl || null,
        primaryColor: plan.client.portalConfig?.primaryColor || null,
      },
      planName: plan.plan?.name || "Assigned plan",
      multiDoctor: plan.multiDoctor,
      perDoctorSchedule: plan.perDoctorSchedule,
      onlineConsultation: plan.onlineConsultation,
      bookingEnabled: !plan.multiDoctor || allDoctors.length > 0,
      showDoctorSelector: plan.multiDoctor && doctors.length > 1,
      doctorSelectionRequired: false,
      doctors,
      multiLocation: locations.length > 1,
      locations,
      defaultDoctorSlug: primarySlug || null,
      defaultLocation: locations[0] || null,
      defaultFee: plan.client.portalConfig?.defaultFee ?? 0,
      bookingFields: { patientAge: bookingForm.showAge, reason: bookingForm.showReason, visitType: bookingForm.showVisitType },
      form: bookingForm,
    };
  } finally { await pool.end(); }
}

export async function createPublicClinicBooking(input: Record<string, unknown>) {
  const clientId = typeof input.clientId === "string" ? input.clientId.trim() : "";
  const date = typeof input.date === "string" ? input.date.trim() : "";
  const time = typeof input.time === "string" ? input.time.trim().slice(0, 5) : "";
  const doctorSlug = typeof input.doctorSlug === "string" ? input.doctorSlug.trim().slice(0, 64) : "";
  const patientName = typeof input.patientName === "string" ? input.patientName.trim() : "";
  const patientPhone = typeof input.patientPhone === "string" ? input.patientPhone.trim() : "";
  const patientEmail = typeof input.patientEmail === "string" ? input.patientEmail.trim().toLowerCase() : "";
  if (!clientId || !validDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !patientName || !patientPhone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) {
    throw new PublicBookingError("clientId, date, time, patientName, patientPhone, and a valid patientEmail are required.", 400);
  }
  const plan = await clinicPlan(clientId);
  const formPool = await clinicPool(clientId);
  const bookingForm = await getClinicBookingForm(formPool).finally(() => formPool.end());
  const bookingFields = { patientAge: bookingForm.showAge, reason: bookingForm.showReason, visitType: bookingForm.showVisitType };
  const customValues = input.customFields && typeof input.customFields === "object" && !Array.isArray(input.customFields)
    ? input.customFields as Record<string, unknown>
    : {};
  if (bookingFields.patientAge && (input.patientAge === undefined || !Number.isFinite(Number(input.patientAge)) || Number(input.patientAge) < 0)) {
    throw new PublicBookingError("patientAge is required by this clinic's booking form.", 400);
  }
  if (bookingFields.reason && (typeof input.reason !== "string" || !input.reason.trim())) {
    throw new PublicBookingError("reason is required by this clinic's booking form.", 400);
  }
  if (bookingFields.visitType && input.visitType !== "First Visit" && input.visitType !== "Follow-up") {
    throw new PublicBookingError("Choose First Visit or Follow-up.", 400);
  }
  const customResponses: { label: string; value: string }[] = [];
  for (const field of bookingForm.fields) {
    const rawValue = customValues[field.id];
    const value = typeof rawValue === "string" || typeof rawValue === "number" ? String(rawValue).trim().slice(0, 2000) : "";
    if (field.required && !value) throw new PublicBookingError(`${field.label} is required.`, 400);
    if (!value) continue;
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new PublicBookingError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
    if (field.type === "number" && !Number.isFinite(Number(value))) throw new PublicBookingError(`${field.label} must be a number.`, 400);
    if (field.type === "date" && !validDate(value)) throw new PublicBookingError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
    if (field.type === "phone" && !/^\+?[\d\s().-]{8,20}$/.test(value)) throw new PublicBookingError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
    if (field.type === "select" && !field.options.includes(value)) throw new PublicBookingError(`Choose a valid ${field.label.toLowerCase()}.`, 400);
    customResponses.push({ label: field.label, value });
  }
  if (input.consultationMode === "Online Video (Google Meet)" && !plan.onlineConsultation) {
    throw new PublicBookingError("Online consultation is not included in this clinic's plan.", 400);
  }
  const rosterPool = await clinicPool(clientId);
  const doctors = await listClinicDoctors(rosterPool).finally(() => rosterPool.end());
  const selectedDoctor = plan.multiDoctor
    ? doctorSlug ? doctors.find((item) => item.slug === doctorSlug) : doctors.length === 1 ? doctors[0] : undefined
    : doctors[0];
  if (plan.multiDoctor && doctorSlug && !selectedDoctor) throw new PublicBookingError("Choose a doctor registered with this clinic.", 400);
  if (!plan.multiDoctor && doctorSlug && selectedDoctor && doctorSlug !== selectedDoctor.slug) {
    throw new PublicBookingError("This clinic's plan does not allow selecting another doctor.", 400);
  }
  const effectiveDoctorSlug = selectedDoctor?.slug || "";
  const pool = await clinicPool(clientId);
  const lockName = ("appt:" + clientId + ":" + date + ":" + time).slice(0, 64);
  let locked = false;
  let appointment: Awaited<ReturnType<typeof saveAppointment>>;
  let appointmentLocation = "";
  try {
    const [lockRows] = await pool.execute<RowDataPacket[]>("SELECT GET_LOCK(?, 5) AS acquired", [lockName]);
    locked = Number(lockRows[0]?.acquired) === 1;
    if (!locked) throw new PublicBookingError("This time is being booked. Please choose another slot.", 409);
    const { slots } = await getPublicBookingSlots(clientId, date, effectiveDoctorSlug);
    const requestedLocation = typeof input.location === "string" ? input.location.trim() : "";
    const matchingTimeSlots = slots.filter((item) => item.time === time);
    const slot = matchingTimeSlots.find((item) => !requestedLocation || item.location === requestedLocation);
    if (!requestedLocation && new Set(matchingTimeSlots.map((item) => item.location)).size > 1) {
      throw new PublicBookingError("Choose a clinic location for this appointment.", 400);
    }
    if (!slot) throw new PublicBookingError("That appointment slot is no longer available.", 409);
    const autoAssignedDoctor = selectedDoctor || slot.doctors?.[0];
    if (plan.multiDoctor && !autoAssignedDoctor) throw new PublicBookingError("No doctor is available for that appointment slot.", 409);
    const fee = Number(plan.client.portalConfig?.defaultFee ?? 0);
    if (!Number.isFinite(fee) || fee < 0) throw new PublicBookingError("fee must be a non-negative number.", 400);
    appointmentLocation = slot.location;
    appointment = await saveAppointment(pool, {
      id: "WEB-" + randomUUID(), date, time, patientName, patientPhone, patientEmail,
      patientAge: Number(input.patientAge) || 0,
      doctorSlug: autoAssignedDoctor?.slug || effectiveDoctorSlug,
      doctorName: autoAssignedDoctor?.name || plan.client.doctorName,
      visitType: input.visitType === "Follow-up" ? "Follow-up" : "First Visit",
      consultationMode: input.consultationMode === "Online Video (Google Meet)" ? "Online Video (Google Meet)" : "In-Clinic (Offline)",
      reason: typeof input.reason === "string" ? input.reason.trim() : "Consultation",
      notes: typeof input.notes === "string" ? input.notes.trim() : "",
      formResponses: customResponses,
      location: slot.location, fee, status: "confirmed", paymentStatus: "pending", paymentMethod: "Pending",
    });
  } finally {
    if (locked) await pool.execute("SELECT RELEASE_LOCK(?)", [lockName]).catch(() => undefined);
    await pool.end();
  }
  const bookingHost = plan.client.customDomain || (plan.client.subdomain ? `${plan.client.subdomain}.appointify360.com` : "appointify360.com");
  try {
    await sendBookingConfirmationEmail({
      clinicName: plan.client.clinicName,
      patientName,
      patientEmail,
      doctorName: appointment.doctorName,
      date,
      time,
      bookingId: appointment.id,
      address: appointmentLocation || plan.client.city,
      clinicPhone: plan.client.phone,
      manageLink: `https://${bookingHost}`,
    });
  } catch (error) {
    console.error(`[msg91-email] Booking confirmation failed for clinic ${plan.client.id}`, error);
  }
  let smsSent = false;
  let smsError: string | undefined;
  try {
    await sendAppointmentSms({
      patientPhone,
      patientName,
      date,
      time,
      clinicId: plan.client.id,
    });
    smsSent = true;
  } catch (error) {
    console.error(`[msg91-sms] Appointment SMS failed for clinic ${plan.client.id}`, error);
    smsError = error instanceof Error ? error.message : "MSG91 SMS failed.";
  }
  let whatsappSent = false;
  let whatsappError: string | undefined;
  try {
    if (!plan.whatsappReminders) throw new Error("WhatsApp reminders are not enabled for this clinic plan.");
    const configuredPool = createConfiguredClinicPoolForPublicBooking(clientId);
    const managedWhatsAppContext = configuredPool ? null : await getManagedClinicPoolByClientId(plan.client.id);
    const whatsappContext = configuredPool ? { clinic: clientId, pool: configuredPool } : managedWhatsAppContext;
    if (!whatsappContext) throw new Error("The clinic WhatsApp database is unavailable.");
    try {
      await initializeSchema(whatsappContext.pool);
      await sendAppointmentWhatsAppConfirmation({
        clinicId: whatsappContext.clinic,
        pool: whatsappContext.pool,
        clinicName: plan.client.clinicName,
        patientName,
        patientPhone,
        doctorName: appointment.doctorName,
        date,
        time,
        location: appointmentLocation || plan.client.city,
      });
    } finally { if (configuredPool) await configuredPool.end(); }
    whatsappSent = true;
  } catch (error) {
    console.error(`[whatsapp] Public booking confirmation failed for clinic ${plan.client.id}`, error);
    whatsappError = error instanceof Error ? error.message : "WhatsApp message failed.";
  }
  return { appointment, notifications: { smsSent, whatsappSent, ...(smsError ? { smsError } : {}), ...(whatsappError ? { whatsappError } : {}) } };
}
