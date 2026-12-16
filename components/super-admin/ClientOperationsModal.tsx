"use client";

import { useState } from "react";
import type { ClientTenant } from "@/lib/super-admin-store";

function trialDateDefault() {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return date.toISOString().slice(0, 10);
}

export default function ClientOperationsModal({ client, onClose, onUpdateClient }: {
  client: ClientTenant;
  onClose: () => void;
  onUpdateClient: (client: ClientTenant) => void;
}) {
  const [subState, setSubState] = useState<NonNullable<ClientTenant["subscription"]>["state"]>(client.subscription?.state || (client.status === "Trial" ? "trial" : "active"));
  const [trialEndsAt, setTrialEndsAt] = useState(client.subscription?.trialEndsAt || (client.status === "Trial" ? trialDateDefault() : ""));
  const [periodEndsAt, setPeriodEndsAt] = useState(client.subscription?.periodEndsAt || "");
  const [graceDays, setGraceDays] = useState(String(client.subscription?.gracePeriodDays ?? 7));
  const [paymentStatus, setPaymentStatus] = useState<NonNullable<ClientTenant["subscription"]>["paymentStatus"]>(client.subscription?.paymentStatus || "paid");
  const [lastPaymentAt, setLastPaymentAt] = useState(client.subscription?.lastPaymentAt || "");
  const [subscriptionNotes, setSubscriptionNotes] = useState(client.subscription?.notes || "");
  const [brandName, setBrandName] = useState(client.portalConfig?.brandName || "");
  const [bookingEnabled, setBookingEnabled] = useState(client.portalConfig?.bookingEnabled ?? true);
  const [defaultFee, setDefaultFee] = useState(String(client.portalConfig?.defaultFee ?? 0));
  const [fieldAge, setFieldAge] = useState(client.portalConfig?.bookingFields?.patientAge ?? false);
  const [fieldReason, setFieldReason] = useState(client.portalConfig?.bookingFields?.reason ?? true);
  const [fieldVisitType, setFieldVisitType] = useState(client.portalConfig?.bookingFields?.visitType ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      onUpdateClient({
        ...client,
        subscription: {
          state: subState,
          trialEndsAt: trialEndsAt || undefined,
          periodEndsAt: periodEndsAt || undefined,
          gracePeriodDays: Math.max(0, Math.min(90, Number(graceDays) || 0)),
          paymentStatus,
          lastPaymentAt: lastPaymentAt || undefined,
          notes: subscriptionNotes.trim() || undefined,
        },
        portalConfig: {
          ...client.portalConfig,
          brandName: brandName.trim() || undefined,
          bookingEnabled,
          defaultFee: Math.max(0, Number(defaultFee) || 0),
          bookingFields: { patientAge: fieldAge, reason: fieldReason, visitType: fieldVisitType },
        },
      });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save clinic settings.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="sa-modal-backdrop" role="presentation" style={{ zIndex: 140 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="sa-modal" role="dialog" aria-modal="true" aria-labelledby="client-settings-title" onSubmit={save} style={{ width: "min(760px, 100%)" }}>
      <header className="sa-modal-head">
        <div><span className="sa-plans-eyebrow">CLIENT MANAGEMENT</span><h2 id="client-settings-title">{client.clinicName} settings</h2><p>Manage subscription status, portal branding, and public booking options.</p></div>
        <button type="button" className="sa-drawer-close" onClick={onClose} aria-label="Close">×</button>
      </header>
      <div className="sa-modal-body">
        {error && <div className="sa-users-error" role="alert">{error}</div>}
        <section className="sa-form-section">
          <div className="sa-form-section-head"><span className="sa-step">1</span><div><h3>Subscription lifecycle</h3><p>Set the manual renewal and payment state for this clinic.</p></div></div>
          <div className="sa-form-grid cols-2">
            <label className="sa-field"><span>Subscription state</span><select className="sa-input" value={subState} onChange={(event) => setSubState(event.target.value as NonNullable<ClientTenant["subscription"]>["state"])}><option value="trial">Trial</option><option value="active">Active</option><option value="past_due">Past due</option><option value="cancelled">Cancelled</option></select></label>
            <label className="sa-field"><span>Payment status</span><select className="sa-input" value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as NonNullable<ClientTenant["subscription"]>["paymentStatus"])}><option value="paid">Paid</option><option value="pending">Pending</option><option value="overdue">Overdue</option></select></label>
            <label className="sa-field"><span>Trial ends</span><input className="sa-input" type="date" value={trialEndsAt} onChange={(event) => setTrialEndsAt(event.target.value)} /></label>
            <label className="sa-field"><span>Current period ends</span><input className="sa-input" type="date" value={periodEndsAt} onChange={(event) => setPeriodEndsAt(event.target.value)} /></label>
            <label className="sa-field"><span>Grace period (days)</span><input className="sa-input" type="number" min="0" max="90" value={graceDays} onChange={(event) => setGraceDays(event.target.value)} /></label>
            <label className="sa-field"><span>Last payment date</span><input className="sa-input" type="date" value={lastPaymentAt} onChange={(event) => setLastPaymentAt(event.target.value)} /></label>
            <label className="sa-field sa-field-wide"><span>Billing notes</span><textarea className="sa-input" rows={3} value={subscriptionNotes} onChange={(event) => setSubscriptionNotes(event.target.value)} placeholder="Manual billing reference or renewal notes" /></label>
          </div>
          <small>Clinic access pauses after the trial or payment grace period expires.</small>
        </section>

        <section className="sa-form-section">
          <div className="sa-form-section-head"><span className="sa-step">2</span><div><h3>Portal and booking</h3><p>These options are returned to the client portal and public booking form.</p></div></div>
          <div className="sa-form-grid cols-2">
            <label className="sa-field"><span>Portal name</span><input className="sa-input" value={brandName} onChange={(event) => setBrandName(event.target.value)} placeholder={client.clinicName} /></label>
            <label className="sa-field"><span>Default consultation fee</span><input className="sa-input" type="number" min="0" step="0.01" value={defaultFee} onChange={(event) => setDefaultFee(event.target.value)} /></label>
          </div>
          <div className="sa-form-grid cols-2">
            <label className="sa-field"><span><input type="checkbox" checked={bookingEnabled} onChange={(event) => setBookingEnabled(event.target.checked)} /> Enable public appointment booking</span></label>
            <label className="sa-field"><span><input type="checkbox" checked={fieldAge} onChange={(event) => setFieldAge(event.target.checked)} /> Ask patient age</span></label>
            <label className="sa-field"><span><input type="checkbox" checked={fieldReason} onChange={(event) => setFieldReason(event.target.checked)} /> Ask reason for visit</span></label>
            <label className="sa-field"><span><input type="checkbox" checked={fieldVisitType} onChange={(event) => setFieldVisitType(event.target.checked)} /> Ask first visit or follow-up</span></label>
          </div>
        </section>
      </div>
      <footer className="sa-modal-foot"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button></footer>
    </form>
  </div>;
}
