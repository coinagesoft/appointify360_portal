"use client";

import React, { useEffect, useState } from "react";
import { getClientFeatureKeys, type ClientTenant, type DynamicPlan } from "@/lib/super-admin-store";

type ClinicUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  title: string;
  active: boolean;
  createdAt: string;
};

const roles = [
  { value: "admin", label: "Admin" },
  { value: "doctor", label: "Doctor" },
  { value: "receptionist", label: "Receptionist" },
  { value: "pharmacist", label: "Pharmacist" },
];

export default function ClinicUsersTab({ clients, plans }: { clients: ClientTenant[]; plans: DynamicPlan[] }) {
  const [clientId, setClientId] = useState(clients[0]?.id || "");
  const [users, setUsers] = useState<ClinicUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [resetUser, setResetUser] = useState<ClinicUser | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("doctor");
  const [title, setTitle] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!clientId && clients[0]) setClientId(clients[0].id);
    if (!clients.some((client) => client.id === clientId)) setClientId(clients[0]?.id || "");
  }, [clientId, clients]);

  useEffect(() => {
    if (!clientId) { setUsers([]); return; }
    let alive = true;
    setLoading(true);
    setError("");
    fetch(`/api/super-admin/clinic-users?clientId=${encodeURIComponent(clientId)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not load clinic users.");
        if (alive) setUsers(result.users || []);
      })
      .catch((reason: unknown) => { if (alive) setError(reason instanceof Error ? reason.message : "Could not load clinic users."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [clientId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/super-admin/clinic-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, name, email, role, title, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error("Your Super Admin session expired. Sign in again.");
      if (!response.ok) throw new Error(result.error || "Could not create clinic user.");
      setUsers((current) => [...current, result.user].sort((a, b) => a.name.localeCompare(b.name)));
      setInitialPassword(password);
      setNotice(`${result.user.name} was added to ${clients.find((client) => client.id === clientId)?.clinicName || "the clinic"}.`);
      setName(""); setEmail(""); setRole("doctor"); setTitle(""); setPassword(""); setShowForm(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create clinic user.");
    } finally { setSaving(false); }
  }

  async function submitPasswordReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetUser) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/super-admin/clinic-users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, userId: resetUser.id, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error("Your Super Admin session expired. Sign in again.");
      if (!response.ok) throw new Error(result.error || "Could not reset this password.");
      setInitialPassword(password);
      setNotice(`Password updated for ${resetUser.name} (${resetUser.email}).`);
      setPassword(""); setResetUser(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset this password.");
    } finally { setSaving(false); }
  }

  async function deleteUser(user: ClinicUser) {
    const clinicName = clients.find((client) => client.id === clientId)?.clinicName || "this clinic";
    if (!window.confirm(`Delete ${user.name} (${user.email}) from ${clinicName}? They will no longer be able to sign in.`)) return;
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/super-admin/clinic-users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, userId: user.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error("Your Super Admin session expired. Sign in again.");
      if (!response.ok) throw new Error(result.error || "Could not delete this clinic user.");
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setNotice(`${user.name} was deleted from ${clinicName}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete this clinic user.");
    }
  }

  const selectedClinic = clients.find((client) => client.id === clientId);
  const selectedPlan = plans.find((plan) => plan.id === selectedClinic?.planId);
  const pharmacistRoleAvailable = Boolean(selectedClinic && selectedPlan && getClientFeatureKeys(selectedClinic, selectedPlan).includes("pharmacist_role"));

  return (
    <section className="sa-users-page">
      <header className="sa-users-heading">
        <div>
          <span className="sa-users-eyebrow">Clinic access</span>
          <h1>Clinic users</h1>
          <p>Manage the sign-in accounts stored in each clinic’s own database.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={!selectedClinic || (selectedClinic.status !== "Active" && selectedClinic.status !== "Trial")} onClick={() => { setError(""); setShowForm(true); }}>
          + Add user
        </button>
      </header>

      <div className="sa-users-toolbar">
        <label className="sa-users-clinic-select">
          <span>Clinic</span>
          <select value={clientId} onChange={(event) => { setClientId(event.target.value); setInitialPassword(""); setNotice(""); }} disabled={!clients.length}>
            {clients.length === 0 && <option value="">No clinics registered</option>}
            {clients.map((client) => <option key={client.id} value={client.id}>{client.clinicName} · {client.status}</option>)}
          </select>
        </label>
        <div className="sa-users-count"><strong>{users.length}</strong><span>{users.length === 1 ? "account" : "accounts"}</span></div>
      </div>

      {notice && <div className="sa-users-notice" role="status">{notice}{initialPassword && <div className="sa-users-password"><span>Initial password (shown once)</span><code>{initialPassword}</code><button type="button" onClick={() => setInitialPassword("")}>Dismiss</button></div>}</div>}
      {error && <div className="sa-users-error" role="alert">{error}</div>}

      <div className="sa-users-table-card">
        <div className="sa-users-table-title"><div><h2>{selectedClinic?.clinicName || "Clinic accounts"}</h2><p>Login details are read from this clinic’s database.</p></div><span>{selectedClinic?.database.dbName || "Database not configured"}</span></div>
        {loading ? <div className="sa-users-empty">Loading clinic users…</div> : users.length ? (
          <div className="sa-users-table-scroll"><table className="sa-users-table"><thead><tr><th>Name</th><th>Login email</th><th>Role</th><th>Title</th><th>Status</th><th>Added</th><th>Actions</th></tr></thead>
            <tbody>{users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong></td><td>{user.email}</td><td><span className="sa-users-role">{roles.find((item) => item.value === user.role)?.label || user.role}</span></td><td>{user.title || "—"}</td><td><span className={`sa-users-status ${user.active ? "is-active" : "is-inactive"}`}>{user.active ? "Active" : "Inactive"}</span></td><td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</td><td><div className="sa-users-actions"><button type="button" className="sa-users-reset-button" onClick={() => { setError(""); setPassword(""); setResetUser(user); }}>Set password</button><button type="button" className="sa-users-delete-button" onClick={() => deleteUser(user)}>Delete</button></div></td></tr>)}</tbody>
          </table></div>
        ) : <div className="sa-users-empty">{selectedClinic ? "No user accounts were found in this clinic database." : "Add a clinic first to manage its users."}</div>}
      </div>

      <p className="sa-users-security-note">Passwords are stored as secure hashes inside the selected clinic database. Super Admin cannot view them after account creation.</p>

      {showForm && selectedClinic && <div className="sa-users-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
        <form className="sa-users-modal" onSubmit={submit}>
          <header><div><span className="sa-users-eyebrow">{selectedClinic.clinicName}</span><h2>Add clinic user</h2><p>Create a login for this clinic only.</p></div><button type="button" aria-label="Close" onClick={() => setShowForm(false)}>×</button></header>
          <div className="sa-users-form-grid">
            <label><span>Full name <b>*</b></span><input value={name} onChange={(event) => setName(event.target.value)} required maxLength={255} autoFocus /></label>
            <label><span>Login email <b>*</b></span><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={255} /></label>
            <label><span>Role <b>*</b></span><select value={role} onChange={(event) => setRole(event.target.value)}>{roles.map((item) => <option key={item.value} value={item.value} disabled={item.value === "pharmacist" && !pharmacistRoleAvailable}>{item.label}{item.value === "pharmacist" && !pharmacistRoleAvailable ? " (feature not assigned)" : ""}</option>)}</select>{!pharmacistRoleAvailable && <small>To add a pharmacist, assign the Pharmacist Role feature to this clinic in Clients &amp; Separate Databases.</small>}</label>
            <label><span>Title / specialty</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} placeholder={role === "doctor" ? "e.g. General Physician" : "Optional"} /></label>
            <label className="sa-users-password-field"><span>Temporary password <b>*</b></span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={1024} /><small>At least 8 characters. Share it securely; it will only be shown once.</small></label>
          </div>
          {error && <div className="sa-users-error" role="alert">{error}</div>}
          <footer><button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Creating…" : "Create user"}</button></footer>
        </form>
      </div>}

      {resetUser && selectedClinic && <div className="sa-users-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setResetUser(null); }}>
        <form className="sa-users-modal sa-users-reset-modal" onSubmit={submitPasswordReset}>
          <header><div><span className="sa-users-eyebrow">{selectedClinic.clinicName}</span><h2>Set a new password</h2><p>For {resetUser.name} · {resetUser.email}</p></div><button type="button" aria-label="Close" onClick={() => setResetUser(null)}>×</button></header>
          <div className="sa-users-form-grid"><label className="sa-users-password-field"><span>New temporary password <b>*</b></span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={1024} autoFocus /><small>The previous password will stop working. This new password is shown once after saving.</small></label></div>
          {error && <div className="sa-users-error" role="alert">{error}</div>}
          <footer><button type="button" className="btn btn-ghost" onClick={() => setResetUser(null)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Updating…" : "Update password"}</button></footer>
        </form>
      </div>}
    </section>
  );
}
