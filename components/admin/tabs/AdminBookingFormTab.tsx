"use client";

import React, { useEffect, useState } from "react";
import { useEntitlements } from "@/lib/entitlements-context";
import { DEFAULT_BOOKING_FORM, type BookingCustomField, type BookingFieldType, type BookingFormDefinition } from "@/lib/booking-form";

const inputStyle: React.CSSProperties = { width: "100%", minHeight: 42, border: "1px solid #d7e1ed", borderRadius: 9, padding: "9px 11px", color: "#122b4d", background: "#fff", font: "inherit" };

export default function AdminBookingFormTab() {
  const { hasFeature, clinicName, isReady } = useEntitlements();
  const [form, setForm] = useState<BookingFormDefinition>(DEFAULT_BOOKING_FORM);
  const [formUrl, setFormUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [savedFormSnapshot, setSavedFormSnapshot] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/booking-form", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load booking form settings.");
      if (active) { setForm(result.form); setSavedFormSnapshot(JSON.stringify(result.form)); setFormUrl(result.formUrl); setQrDataUrl(result.qrDataUrl); }
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load booking form settings."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const hasUnsavedChanges = JSON.stringify(form) !== savedFormSnapshot;

  function updateForm(patch: Partial<BookingFormDefinition>) { setForm((current) => ({ ...current, ...patch })); }
  function updateField(id: string, patch: Partial<BookingCustomField>) {
    updateForm({ fields: form.fields.map((field) => field.id === id ? { ...field, ...patch } : field) });
  }
  function addField() {
    if (form.fields.length >= 12) return;
    const id = `field_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    updateForm({ fields: [...form.fields, { id, label: "New question", type: "text", required: false, options: [] }] });
  }
  function moveField(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= form.fields.length) return;
    const fields = [...form.fields];
    [fields[index], fields[nextIndex]] = [fields[nextIndex], fields[index]];
    updateForm({ fields });
  }

  async function save() {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/booking-form", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ form }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save booking form.");
      setForm(result.form); setSavedFormSnapshot(JSON.stringify(result.form)); setMessage("Your clinic booking form is saved and live.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save booking form."); }
    finally { setSaving(false); }
  }

  async function copyText(value: string, success: string) {
    try { await navigator.clipboard.writeText(value); setMessage(success); setError(""); }
    catch { setError("Clipboard access is unavailable. Select and copy the text manually."); }
  }

  async function shareWhatsApp() {
    setSharing(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/booking-form/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not share the booking form.");
      setMessage("The booking QR and form link were sent on WhatsApp.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not share the booking form."); }
    finally { setSharing(false); }
  }

  if (!isReady || loading) return <section className="dash-panel" style={{ padding: 28 }}>Loading booking form…</section>;
  if (!hasFeature("booking_form_builder")) return <section className="dash-panel" style={{ padding: 28 }}><h1>Booking form builder is not enabled</h1><p>Ask your Super Admin to enable the Booking Form Builder feature for this clinic.</p></section>;

  return <section className="booking-builder">
    <header className="booking-builder-heading"><div><span className="ops-eyebrow">PUBLIC APPOINTMENTS</span><h1>Booking form builder</h1><p>Start with the ready to use clinic booking form, then add the questions your clinic needs.</p></div><button type="button" className="ops-primary" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save and publish"}</button></header>
    {(error || message) && <div className={error ? "booking-builder-alert is-error" : "booking-builder-alert"} role={error ? "alert" : "status"}>{error || message}</div>}

    <div className="booking-builder-grid">
      <div className="booking-builder-main">
        <section className="booking-builder-card"><div className="booking-builder-card-head"><div><h2>Appointment details</h2><p>These fields power appointment scheduling and stay on the form.</p></div><span className="booking-builder-required">Required</span></div>
          <div className="booking-core-fields"><span>Patient name *</span><span>Phone number *</span><span>Email *</span><span>Appointment date *</span><span>Available time slot *</span></div>
          <p className="booking-required-help">These fields are always required so the clinic can identify the patient and create a valid appointment.</p>
          <div className="booking-builder-toggles">
            {([["showAge", "Patient age"], ["showReason", "Reason for visit"], ["showVisitType", "Visit type"]] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={form[key]} onChange={(event) => updateForm({ [key]: event.target.checked })} /><span>{label}</span></label>)}
          </div>
        </section>

        <section className="booking-builder-card"><div className="booking-builder-card-head"><div><h2>Your questions</h2><p>Add the information you need from every patient. Up to 12 fields.</p></div><button type="button" className="ops-secondary" onClick={addField} disabled={form.fields.length >= 12}>+ Add field</button></div>
          {!form.fields.length && <div className="booking-builder-empty">No custom questions yet. Add a field for items such as symptoms, referral source, or preferred language.</div>}
          <div className="booking-field-list">{form.fields.map((field, index) => <article className="booking-field-editor" key={field.id}><div className="booking-field-number">{index + 1}</div><div className="booking-field-controls">
            <label><span>Question label</span><input style={inputStyle} maxLength={80} value={field.label} onChange={(event) => updateField(field.id, { label: event.target.value })} /></label>
            <label><span>Answer type</span><select style={inputStyle} value={field.type} onChange={(event) => { const type = event.target.value as BookingFieldType; updateField(field.id, { type, options: type === "select" ? field.options.length ? field.options : ["Option 1", "Option 2"] : [] }); }}><option value="text">Short text</option><option value="textarea">Long text</option><option value="email">Email</option><option value="phone">Phone number</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown</option></select></label>
            {field.type === "select" && <label className="booking-field-options"><span>Options, separated by commas</span><input style={inputStyle} value={field.options.join(", ")} onChange={(event) => updateField(field.id, { options: event.target.value.split(",").map((option) => option.trim()).filter(Boolean).slice(0, 20) })} /></label>}
            <label className="booking-field-required"><input type="checkbox" checked={field.required} onChange={(event) => updateField(field.id, { required: event.target.checked })} /><span>Required</span></label>
          </div><div className="booking-field-actions"><button type="button" onClick={() => moveField(index, -1)} disabled={index === 0} aria-label={`Move ${field.label} up`}>↑</button><button type="button" onClick={() => moveField(index, 1)} disabled={index === form.fields.length - 1} aria-label={`Move ${field.label} down`}>↓</button><button type="button" className="booking-field-remove" onClick={() => updateForm({ fields: form.fields.filter((candidate) => candidate.id !== field.id) })}>Remove</button></div></article>)}</div>
        </section>

        <section className="booking-builder-card"><div className="booking-builder-card-head"><div><h2>Booking link and QR code</h2><p>Share this clinic specific appointment form with patients.</p></div></div>
          <label className="booking-share-label">Public booking link<input readOnly style={inputStyle} value={formUrl} /></label><button type="button" className="ops-secondary" onClick={() => void copyText(formUrl, "Booking link copied.")}>Copy booking link</button>
          {qrDataUrl && <div className="booking-qr-card"><img src={qrDataUrl} alt={`QR code for ${clinicName || "clinic"} appointment booking form`} /><div><strong>Scan to open your booking form</strong><span>Patients can scan this code with their phone camera.</span><a href={qrDataUrl} download={`${(clinicName || "clinic").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-booking-qr.png`}>Download QR code</a></div></div>}
        </section>
      </div>

      <aside className="booking-builder-side">
        <section className="booking-builder-card booking-form-preview"><div className="booking-builder-card-head"><div><h2>Form preview</h2><p>Preview updates as you edit your fields.</p></div><span className="booking-builder-required">Preview</span></div>
          <div className="booking-preview-sheet">
            <div className="booking-preview-brand"><span>{clinicName || "Your clinic"}</span><strong>Book an appointment</strong><small>Complete the form to request a visit.</small></div>
            <div className="booking-preview-fields">
              <label><span>Patient name *</span><i>Enter patient name</i></label>
              <label><span>Phone number *</span><i>Enter phone number</i></label>
              <label><span>Email address *</span><i>Enter email address</i></label>
              <label><span>Appointment date *</span><i>Choose a date</i></label>
              <div className="booking-preview-time"><span>Available time slot *</span><div><i>09:30 AM</i><i>10:15 AM</i><i>11:00 AM</i></div></div>
              {form.showAge && <label><span>Patient age *</span><i>Enter patient age</i></label>}
              {form.showReason && <label className="booking-preview-full"><span>Reason for visit *</span><i className="booking-preview-textarea">Tell us what you need help with</i></label>}
              {form.showVisitType && <label><span>Visit type *</span><i>First Visit⌄</i></label>}
              {form.fields.map((field) => <label className={field.type === "textarea" ? "booking-preview-full" : ""} key={field.id}><span>{field.label}{field.required ? " *" : ""}</span><i>{field.type === "select" ? `Choose ${field.label.toLowerCase()}` : field.type === "textarea" ? "Enter your answer" : `Enter ${field.label.toLowerCase()}`}</i></label>)}
              <button type="button" disabled>Book appointment</button>
            </div>
          </div>
        </section>
        <section className="booking-builder-card booking-share-card"><span className="booking-share-icon">↗</span><h2>Send form QR on WhatsApp</h2><p>Send a scannable QR image and the public form link to a patient or contact.</p>
          {hasFeature("whatsapp_reminders") ? <><label className="booking-share-label">WhatsApp number<input style={inputStyle} type="tel" placeholder="+91 98765 43210" value={phone} onChange={(event) => setPhone(event.target.value)} /></label><button type="button" className="ops-primary" disabled={sharing || !phone.trim() || hasUnsavedChanges} onClick={() => void shareWhatsApp()}>{sharing ? "Sending…" : "Send QR and link"}</button><small>{hasUnsavedChanges ? "Save and publish your changes before sharing." : "The clinic WhatsApp account must be connected first."}</small></> : <div className="booking-share-locked">WhatsApp sharing is not available on this clinic plan. You can still copy and share the booking link or QR code.</div>}
        </section>
      </aside>
    </div>
  </section>;
}
