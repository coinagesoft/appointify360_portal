"use client";

import { useEffect, useState } from "react";

type AuditEntry = {
  id: string;
  clientId: string | null;
  actor: string;
  action: string;
  summary: string;
  createdAt: string;
};

export default function AuditLogTab() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/super-admin/audit?limit=100", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not load activity.");
        if (alive) setLogs(result.logs || []);
      })
      .catch((reason: unknown) => { if (alive) setError(reason instanceof Error ? reason.message : "Could not load activity."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  return <section className="tab-pane-fade">
    <div className="sa-plans-heading"><span className="sa-plans-eyebrow">PLATFORM HISTORY</span><h3 className="section-title">Audit activity</h3><p className="section-subtitle">Recent client, plan, subscription, feature, and user changes.</p></div>
    {error && <div className="super-admin-data-error" role="alert">{error}</div>}
    {loading ? <p>Loading activity…</p> : logs.length === 0 ? <p>No activity has been recorded yet.</p> : (
      <div className="sa-users-table-card"><div className="sa-users-table-scroll"><table className="sa-users-table">
        <thead><tr><th>Time</th><th>Clinic</th><th>Action</th><th>Change</th><th>Actor</th></tr></thead>
        <tbody>{logs.map((log) => <tr key={log.id}><td>{new Date(log.createdAt).toLocaleString()}</td><td>{log.clientId || "Platform"}</td><td>{log.action}</td><td>{log.summary}</td><td>{log.actor}</td></tr>)}</tbody>
      </table></div></div>
    )}
  </section>;
}
