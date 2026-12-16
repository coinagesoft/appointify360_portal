"use client";

import { useCallback, useEffect, useState } from "react";

type UserRequest = {
  id: string; clientId: string; clinicName: string; requestedBy: string;
  name: string; email: string; role: string; title: string; createdAt: string;
};

export default function ClinicUserRequests() {
  const [requests, setRequests] = useState<UserRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/super-admin/user-requests", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load staff requests.");
      setRequests(result.requests || []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load staff requests."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function decide(item: UserRequest, decision: "approve" | "reject") {
    setBusyId(item.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/super-admin/user-requests", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id, decision }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Could not ${decision} this request.`);
      setRequests((current) => current.filter((request) => request.id !== item.id));
      if (decision === "approve") {
        setNotice(`${item.name} was added to ${item.clinicName}. Temporary password: ${result.temporaryPassword}`);
      } else setNotice(`Request for ${item.name} was rejected.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : `Could not ${decision} this request.`); }
    finally { setBusyId(""); }
  }

  return <section className="sa-users-page">
    <header className="sa-users-heading"><div><span className="sa-users-eyebrow">CLIENT OPERATIONS</span><h1>Staff requests</h1><p>Review requests submitted by multi-doctor clinics.</p></div><button type="button" className="btn-reload" onClick={() => void load()} disabled={loading}>Refresh</button></header>
    {error && <div className="sa-users-error" role="alert">{error}</div>}
    {notice && <div className="sa-users-notice" role="status">{notice}</div>}
    <div className="sa-users-table-card">
      <div className="sa-users-table-title"><div><h2>Pending requests</h2><p>Approved accounts are created immediately in the clinic database.</p></div><span>{requests.length} pending</span></div>
      {loading ? <div className="sa-users-empty">Loading requests…</div> : requests.length === 0 ? <div className="sa-users-empty">No staff requests are waiting for review.</div> :
        <div className="sa-users-table-scroll"><table className="sa-users-table"><thead><tr><th>Clinic</th><th>Requested user</th><th>Role</th><th>Requested by</th><th>Date</th><th>Actions</th></tr></thead><tbody>
          {requests.map((item) => <tr key={item.id}><td><strong>{item.clinicName}</strong></td><td><strong>{item.name}</strong><small style={{ display: "block" }}>{item.email}{item.title ? ` · ${item.title}` : ""}</small></td><td><span className="sa-users-role">{item.role}</span></td><td>{item.requestedBy}</td><td>{new Date(item.createdAt).toLocaleString()}</td><td><div className="sa-users-actions"><button type="button" className="sa-users-reset-button" disabled={Boolean(busyId)} onClick={() => void decide(item, "approve")}>{busyId === item.id ? "Working…" : "Approve"}</button><button type="button" className="sa-users-delete-button" disabled={Boolean(busyId)} onClick={() => void decide(item, "reject")}>Reject</button></div></td></tr>)}
        </tbody></table></div>}
    </div>
  </section>;
}
