"use client";

import React, { useEffect, useState } from "react";
import type { BookingFormDefinition } from "@/lib/booking-form";

interface PublicBookingConfig {
  clientId: string;
  clinicName: string;
  branding: { brandName: string; logoUrl: string | null; primaryColor: string | null };
  bookingEnabled: boolean;
  showDoctorSelector: boolean;
  doctors: { name: string; slug: string }[];
  multiLocation: boolean;
  locations: string[];
  defaultDoctorSlug: string | null;
  defaultLocation: string | null;
  onlineConsultation: boolean;
  form: BookingFormDefinition;
}
interface Slot { time: string; location: string; doctors?: { slug: string; name: string }[]; doctorSlug?: string; doctorName?: string }

function todayInClinic() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()); }
function slotLabel(value: string) { const [hour, minute] = value.split(":").map(Number); return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" }).format(new Date(Date.UTC(2020, 0, 1, hour, minute))); }

export default function ClinicBookingForm({ clientId }: { clientId: string }) {
  const [config, setConfig] = useState<PublicBookingConfig | null>(null);
  const [date, setDate] = useState(todayInClinic);
  const [doctorSlug, setDoctorSlug] = useState("");
  const [location, setLocation] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [time, setTime] = useState("");
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/public/booking-config?clientId=${encodeURIComponent(clientId)}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "This clinic is not accepting online appointments.");
      if (active) {
        setConfig(result);
        setDoctorSlug(result.defaultDoctorSlug || "");
        setLocation(result.defaultLocation || "");
      }
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load this clinic's booking form."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [clientId]);

  useEffect(() => {
    if (!config) return;
    let active = true;
    setSlotsLoading(true); setTime(""); setError("");
    const params = new URLSearchParams({ clientId, date });
    if (doctorSlug) params.set("doctorSlug", doctorSlug);
    fetch(`/api/public/booking-slots?${params}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load available times.");
      if (active) setSlots(result.slots || []);
    }).catch((reason) => { if (active) { setSlots([]); setError(reason instanceof Error ? reason.message : "Could not load available times."); } })
      .finally(() => { if (active) setSlotsLoading(false); });
    return () => { active = false; };
  }, [clientId, config, date, doctorSlug]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!config || !time) { setError("Choose an available appointment time."); return; }
    const selectedSlot = slots.find((slot) => slot.time === time && (!location || slot.location === location));
    if (!selectedSlot) { setError("That time is no longer available. Choose another appointment time."); return; }
    setSubmitting(true); setError(""); setSuccess("");
    const values = new FormData(formElement);
    const selectedDoctorSlug = doctorSlug || selectedSlot.doctorSlug || selectedSlot.doctors?.[0]?.slug || "";
    const payload: Record<string, unknown> = {
      clientId, date, time, doctorSlug: selectedDoctorSlug, location: location || selectedSlot.location,
      patientName: values.get("patientName"), patientPhone: values.get("patientPhone"), patientEmail: values.get("patientEmail"),
      consultationMode: values.get("consultationMode") || "In-Clinic (Offline)",
      customFields: customValues,
    };
    if (config.form.showAge) payload.patientAge = values.get("patientAge");
    if (config.form.showReason) payload.reason = values.get("reason");
    if (config.form.showVisitType) payload.visitType = values.get("visitType");
    try {
      const response = await fetch("/api/public/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not book this appointment.");
      setSuccess(`Your appointment request is confirmed for ${date} at ${slotLabel(time)}. Reference: ${result.appointment?.id || "received"}.`);
      setTime("");
      setCustomValues({});
      formElement.reset();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not book this appointment."); }
    finally { setSubmitting(false); }
  }

  const brandColor = config?.branding.primaryColor || "#1264d8";
  if (loading) return <main className="public-booking-page"><div className="public-booking-card">Loading clinic booking form…</div></main>;
  if (!config) return <main className="public-booking-page"><div className="public-booking-card"><h1>Booking form unavailable</h1><p>{error || "This clinic could not be found."}</p></div></main>;
  if (!config.bookingEnabled) return <main className="public-booking-page"><div className="public-booking-card"><h1>Online booking unavailable</h1><p>Please contact {config.clinicName} directly to book.</p></div></main>;

  return <main className="public-booking-page" style={{ "--booking-brand": brandColor } as React.CSSProperties}><section className="public-booking-card">
    <header className="public-booking-header">{config.branding.logoUrl && <img src={config.branding.logoUrl} alt="" />}<div><span>ONLINE APPOINTMENTS</span><h1>{config.branding.brandName || config.clinicName}</h1><p>Complete this form to request an appointment.</p></div></header>
    {error && <div className="public-booking-message is-error" role="alert">{error}</div>}
    {success ? <div className="public-booking-success" role="status"><span>✓</span><h2>Appointment booked</h2><p>{success}</p><button type="button" onClick={() => { setSuccess(""); setError(""); }}>Book another appointment</button></div> : <form className="public-booking-form" onSubmit={(event) => void submit(event)}>
      <div className="public-booking-fields">
        <label><span>Patient name *</span><input name="patientName" autoComplete="name" required maxLength={180} /></label>
        <label><span>Phone number *</span><input name="patientPhone" type="tel" autoComplete="tel" required maxLength={32} /></label>
        <label><span>Email address *</span><input name="patientEmail" type="email" autoComplete="email" required maxLength={255} /></label>
        {config.showDoctorSelector && <label><span>Choose doctor</span><select value={doctorSlug} onChange={(event) => setDoctorSlug(event.target.value)}><option value="">Any available doctor</option>{config.doctors.map((doctor) => <option key={doctor.slug} value={doctor.slug}>{doctor.name}</option>)}</select></label>}
        <label><span>Appointment date *</span><input type="date" min={todayInClinic()} required value={date} onChange={(event) => setDate(event.target.value)} /></label>
        {config.multiLocation && <label><span>Clinic location *</span><select required value={location} onChange={(event) => { setLocation(event.target.value); setTime(""); }}><option value="">Choose a location</option>{config.locations.map((item) => <option key={item}>{item}</option>)}</select></label>}
        {config.form.showAge && <label><span>Patient age *</span><input name="patientAge" type="number" min="0" max="125" required /></label>}
        {config.form.showVisitType && <label><span>Visit type *</span><select name="visitType" required><option value="First Visit">First Visit</option><option value="Follow-up">Follow-up</option></select></label>}
        {config.onlineConsultation && <label><span>Consultation type</span><select name="consultationMode"><option value="In-Clinic (Offline)">In clinic</option><option value="Online Video (Google Meet)">Online video</option></select></label>}
        {config.form.showReason && <label className="public-booking-wide"><span>Reason for visit *</span><textarea name="reason" rows={3} required maxLength={2000} /></label>}
        {config.form.fields.map((field) => <label className={field.type === "textarea" ? "public-booking-wide" : ""} key={field.id}><span>{field.label}{field.required ? " *" : ""}</span>{field.type === "textarea" ? <textarea rows={3} required={field.required} maxLength={2000} value={customValues[field.id] || ""} onChange={(event) => setCustomValues((current) => ({ ...current, [field.id]: event.target.value }))} /> : field.type === "select" ? <select required={field.required} value={customValues[field.id] || ""} onChange={(event) => setCustomValues((current) => ({ ...current, [field.id]: event.target.value }))}><option value="">Choose an option</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select> : <input type={field.type === "phone" ? "tel" : field.type} required={field.required} maxLength={field.type === "number" ? undefined : 2000} value={customValues[field.id] || ""} onChange={(event) => setCustomValues((current) => ({ ...current, [field.id]: event.target.value }))} />}</label>)}
      </div>
      <fieldset className="public-booking-slots"><legend>Available appointment times *</legend>{slotsLoading ? <p>Loading available times…</p> : slots.length ? <div>{slots.filter((slot) => !config.multiLocation || !location || slot.location === location).map((slot) => <button key={`${slot.time}-${slot.location}`} type="button" className={time === slot.time ? "is-selected" : ""} onClick={() => { setTime(slot.time); if (!location && slot.location) setLocation(slot.location); }} aria-pressed={time === slot.time}>{slotLabel(slot.time)}{config.multiLocation && <small>{slot.location}</small>}</button>)}</div> : <p>No appointment times are available for this date. Please choose another date.</p>}</fieldset>
      <button className="public-booking-submit" type="submit" disabled={submitting || slotsLoading || !time}>{submitting ? "Booking…" : "Book appointment"}</button>
      <small className="public-booking-footnote">Your appointment will be added to {config.clinicName}.</small>
    </form>}
  </section></main>;
}
