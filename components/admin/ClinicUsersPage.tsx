"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEntitlements } from "@/lib/entitlements-context";

export default function ClinicUsersPage() {
  const router = useRouter();
  const { activeClient, hasFeature } = useEntitlements();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState("doctor");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isMultiDoctor = hasFeature("multi_doctor");
  const canRequestPharmacist = hasFeature("pharmacist_role");

  useEffect(() => {
    if (!isMultiDoctor) router.replace("/admin");
  }, [isMultiDoctor, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/user-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, title, role }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not submit the staff request.");
      setNotice("Request sent to Super Admin for review. The account will be created after approval.");
      setName(""); setEmail(""); setTitle(""); setRole("doctor");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit the staff request.");
    } finally { setSaving(false); }
  }

  if (!isMultiDoctor) return null;

  return <section className="sa-users-page">
    <header className="sa-users-heading"><div><span className="sa-users-eyebrow">TEAM ACCESS</span><h1>Request a staff account</h1><p>{activeClient?.clinicName || "Your clinic"} · Multi-doctor plan</p></div></header>
    {error && <div className="sa-users-error" role="alert">{error}</div>}
    {notice && <div className="sa-users-notice" role="status">{notice}</div>}
    <div className="sa-users-layout">
      <form className="sa-users-inline-form" onSubmit={submit}>
        <h2>Staff account request</h2>
        <p className="sa-users-form-description">Send the requested staff details to Super Admin. They’ll review and approve the account.</p>
        <label><span>Full name *</span><input className="sa-users-control" value={name} onChange={(event) => setName(event.target.value)} required maxLength={255} /></label>
        <label><span>Login email *</span><input className="sa-users-control" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={255} /></label>
        <label><span>Requested role *</span><select className="sa-users-control" value={role} onChange={(event) => setRole(event.target.value)}><option value="doctor">Doctor</option><option value="receptionist">Receptionist</option>{canRequestPharmacist && <option value="pharmacist">Pharmacist</option>}</select></label>
        <label><span>Title / specialty</span><input className="sa-users-control" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} placeholder={role === "doctor" ? "e.g. General Physician" : "Optional"} /></label>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Sending request…" : "Send request"}</button>
      </form>
      <aside className="sa-users-table-card sa-users-request-note"><div className="sa-users-table-title"><div><h2>What happens next</h2><p>Super Admin reviews clinic staff requests.</p></div></div><ol><li>Submit the staff member’s name, email, and role.</li><li>The request appears in the Super Admin panel for approval.</li><li>After approval, the account is added to this clinic and Super Admin can share its temporary password.</li></ol></aside>
    </div>
  </section>;
}
