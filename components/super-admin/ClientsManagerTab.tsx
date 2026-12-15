"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ClientTenant,
  ClientDatabaseConfig,
  DynamicPlan,
  provisionSeparateClientDatabase,
} from "@/lib/super-admin-store";
import {
  IconUsers,
  IconCheck,
  IconPlus,
  IconCross,
  IconTrash,
  IconBuilding,
  IconExternalLink,
  IconCopy,
} from "@/components/admin/AdminIcons";

interface ClientsManagerTabProps {
  clients: ClientTenant[];
  plans: DynamicPlan[];
  activeClientId: string;
  onAddClient: (client: ClientTenant) => void;
  onUpdateClient: (updated: ClientTenant) => void;
  onDeleteClient: (id: string) => void;
  onLaunchClientPortal: (client: ClientTenant) => void;
}

export default function ClientsManagerTab({
  clients,
  plans,
  activeClientId,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
  onLaunchClientPortal,
}: ClientsManagerTabProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [inspectDbClient, setInspectDbClient] = useState<ClientTenant | null>(null);
  const [toast, setToast] = useState("");

  // Add client form state
  const [clinicName, setClinicName] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [specialty, setSpecialty] = useState("General & Multispeciality");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Pune");
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id || "plan-solo");
  const [status, setStatus] = useState<ClientTenant["status"]>("Active");

  // Separate DB configuration state
  const [dbEngine, setDbEngine] = useState<ClientDatabaseConfig["dbEngine"]>("MySQL 8.0 (Isolated Schema)");
  const [customDbName, setCustomDbName] = useState("");
  const [customDbHost, setCustomDbHost] = useState("db-node-01.appointify.internal");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          c.clinicName.toLowerCase().includes(q) ||
          c.doctorName.toLowerCase().includes(q) ||
          c.subdomain.toLowerCase().includes(q) ||
          c.database.dbName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (planFilter !== "all" && c.planId !== planFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      return true;
    });
  }, [clients, search, planFilter, statusFilter]);

  function handleSubdomainChange(val: string) {
    const clean = val.toLowerCase().replace(/[^a-z0-9]/g, "");
    setSubdomain(clean);
    if (!customDbName || customDbName.startsWith("appointify_db_")) {
      setCustomDbName(clean ? `appointify_db_${clean}` : "");
    }
  }

  function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicName.trim() || !doctorName.trim() || !subdomain.trim()) return;

    const newId = `CLT-${Math.floor(104 + Math.random() * 890)}`;
    const provisionedDb = provisionSeparateClientDatabase(
      newId,
      subdomain,
      dbEngine,
      customDbName,
      customDbHost
    );

    const newClient: ClientTenant = {
      id: newId,
      clinicName: clinicName.trim(),
      doctorName: doctorName.trim(),
      specialty: specialty.trim() || "General Medicine",
      email: email.trim() || `admin@${subdomain}.com`,
      phone: phone.trim() || "9876543210",
      city: city.trim() || "Pune",
      subdomain: subdomain.trim(),
      customDomain: customDomain.trim() || undefined,
      planId: selectedPlanId || plans[0]?.id || "plan-solo",
      status,
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      database: provisionedDb,
    };

    onAddClient(newClient);
    setShowAddModal(false);
    notify(`Client "${newClient.clinicName}" created with separate DB "${provisionedDb.dbName}"`);

    setClinicName("");
    setDoctorName("");
    setPhone("");
    setEmail("");
    setSubdomain("");
    setCustomDomain("");
    setCustomDbName("");
  }

  const activeCount = clients.filter((c) => c.status === "Active").length;
  const totalStorageMb = clients.reduce((sum, c) => sum + c.database.storageUsedMb, 0).toFixed(1);

  return (
    <div className="tab-pane-fade">
      {/* 4 KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconUsers size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Clients</span>
            <strong className="kpi-value">{clients.length}</strong>
            <span className="kpi-meta">{activeCount} active clinics</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "#ECFDF5", color: "#059669" }}>
            <IconBuilding size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Separate Databases</span>
            <strong className="kpi-value">{clients.length}</strong>
            <span className="kpi-meta">Dedicated DB per client</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconCheck size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Dynamic Plans</span>
            <strong className="kpi-value">{plans.length}</strong>
            <span className="kpi-meta">Configurable feature sets</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "#FFF2EA", color: "var(--cta)" }}>
            <span style={{ fontWeight: 800, fontSize: 15 }}>DB</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Local Storage Used</span>
            <strong className="kpi-value">{totalStorageMb} MB</strong>
            <span className="kpi-meta">Isolated tenant namespaces</span>
          </div>
        </div>
      </div>

      {/* Header Row */}
      <div className="directory-header-row">
        <div>
          <h3 className="section-title">Client Tenants &amp; Separate Databases</h3>
          <p className="section-subtitle">
            View customers, add new clinics with their own separate database, and assign dynamic plans.
          </p>
        </div>

        <button
          type="button"
          className="btn-quick-leave"
          onClick={() => {
            setSelectedPlanId(plans[0]?.id || "plan-solo");
            setShowAddModal(true);
          }}
        >
          <IconPlus size={15} />
          <span>Add Client + New DB</span>
        </button>
      </div>

      {/* Filters */}
      <div className="table-controls-bar">
        <div className="search-box-wrap">
          <input
            className="admin-search-input"
            placeholder="Search clinic, doctor, subdomain, or database name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="admin-select" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">All Plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} Plan
            </option>
          ))}
        </select>

        <select className="admin-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Trial">Trial</option>
          <option value="Pending">Pending</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      {toast && (
        <div className="sa-toast">
          <IconCheck size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* Clients Table */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <div>
            <h4 className="widget-title" style={{ margin: 0, fontSize: 16 }}>
              Registered Clinic Customers ({filteredClients.length})
            </h4>
            <span className="results-total-sub">
              Stored locally with isolated DB namespaces per tenant
            </span>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Client &amp; Clinic</th>
                <th>Domain &amp; Contact</th>
                <th>Separate Database</th>
                <th>Assigned Plan</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "36px", color: "var(--muted)" }}>
                    No clients matching current filters.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const assignedPlan = plans.find((p) => p.id === client.planId) || plans[0];
                  const isActivePortal = client.id === activeClientId;

                  return (
                    <tr key={client.id}>
                      <td>
                        <div className="cell-patient" style={{ gap: 3 }}>
                          <div className="patient-name-row">
                            <strong style={{ color: "var(--primary-dark)", fontSize: 14.5 }}>
                              {client.clinicName}
                            </strong>
                            {isActivePortal && (
                              <span className="patient-repeat-count-pill">Active Portal</span>
                            )}
                          </div>
                          <span className="patient-meta" style={{ color: "#44476A" }}>
                            {client.doctorName} &bull; {client.city}
                          </span>
                          <span className="patient-email">{client.specialty}</span>
                        </div>
                      </td>

                      <td>
                        <div className="cell-patient" style={{ gap: 3 }}>
                          <strong style={{ color: "var(--primary)", fontSize: 13.5 }}>
                            {client.subdomain}.appointify.in
                          </strong>
                          <span className="patient-meta" style={{ color: "#44476A" }}>
                            {client.phone}
                          </span>
                          <span className="patient-email">{client.email}</span>
                        </div>
                      </td>

                      <td>
                        <div className="cell-patient" style={{ gap: 5 }}>
                          <span className="sa-db-pill">
                            {client.database.dbName}
                          </span>
                          <span className="patient-meta">
                            {client.database.dbEngine.split(" ")[0]} &bull; {client.database.tablesProvisioned.length} tables
                          </span>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 165 }}>
                          <select
                            className="admin-select"
                            style={{ padding: "7px 10px", fontSize: 13, color: "var(--primary-dark)" }}
                            value={client.planId}
                            onChange={(e) => {
                              const nextPlan = plans.find((p) => p.id === e.target.value);
                              onUpdateClient({ ...client, planId: e.target.value });
                              notify(`Assigned "${nextPlan?.name}" plan to ${client.clinicName}`);
                            }}
                          >
                            {plans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.features.length} features)
                              </option>
                            ))}
                          </select>
                          <span style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 500 }}>
                            {assignedPlan?.limits.doctors}
                          </span>
                        </div>
                      </td>

                      <td>
                        <select
                          className={`status-dropdown ${
                            client.status === "Active"
                              ? "status-confirmed"
                              : client.status === "Suspended"
                              ? "status-cancelled"
                              : "status-completed"
                          }`}
                          value={client.status}
                          onChange={(e) => {
                            onUpdateClient({
                              ...client,
                              status: e.target.value as ClientTenant["status"],
                            });
                            notify(`Updated ${client.clinicName} status to ${e.target.value}`);
                          }}
                        >
                          <option value="Active">Active</option>
                          <option value="Trial">Trial</option>
                          <option value="Pending">Pending</option>
                          <option value="Suspended">Suspended</option>
                        </select>
                      </td>

                      <td>
                        <div className="cell-actions-wrap">
                          <button
                            type="button"
                            className="action-pill action-pill-notes"
                            style={{ width: "auto", padding: "0 12px" }}
                            title="Inspect Separate Database Schema & Credentials"
                            onClick={() => setInspectDbClient(client)}
                          >
                            <span>DB Info</span>
                          </button>
                          <button
                            type="button"
                            className="action-pill action-pill-reschedule"
                            style={{ width: "auto", padding: "0 12px" }}
                            title="Open Clinic Portal as this Client"
                            onClick={() => {
                              onLaunchClientPortal(client);
                              router.push("/app");
                            }}
                          >
                            <IconExternalLink size={13} />
                            <span>Portal</span>
                          </button>
                          {clients.length > 1 && (
                            <button
                              type="button"
                              className="action-pill-del"
                              title="Delete Client & Database"
                              onClick={() => {
                                if (confirm(`Remove client "${client.clinicName}" and its isolated database record?`)) {
                                  onDeleteClient(client.id);
                                  notify(`Removed client ${client.clinicName}`);
                                }
                              }}
                            >
                              <IconTrash size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Client + Provision Separate DB Modal */}
      {showAddModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 130 }}>
          <section
            className="modal-card"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: "680px", width: "95%" }}
          >
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Tenant Onboarding &amp; DB Provisioning
                </span>
                <h2 style={{ margin: "2px 0 0" }}>Add New Client with Separate DB</h2>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateClient} style={{ paddingTop: 18 }}>
              <h4 style={{ fontSize: 14, color: "var(--primary-dark)", margin: "0 0 12px" }}>
                1. Clinic &amp; Owner Details
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 }}>
                <div className="field">
                  <label>Clinic Name *</label>
                  <input
                    className="input"
                    placeholder="e.g. Apex Care Hospital"
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Primary Doctor / Owner *</label>
                  <input
                    className="input"
                    placeholder="e.g. Dr. Sneha Kulkarni"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label>Specialty</label>
                  <input className="input" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input className="input" placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="field">
                  <label>City</label>
                  <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label>Email</label>
                  <input className="input" placeholder="doctor@clinic.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="field">
                  <label>Subdomain *</label>
                  <input
                    className="input"
                    placeholder="apexcare"
                    value={subdomain}
                    onChange={(e) => handleSubdomainChange(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Custom Domain (optional)</label>
                  <input className="input" placeholder="apexcare.in" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} />
                </div>
              </div>

              <h4 style={{ fontSize: 14, color: "var(--primary-dark)", margin: "8px 0 10px" }}>
                2. Assign Plan &amp; Account Status
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 12 }}>
                <div className="field">
                  <label>Assigned Plan</label>
                  <select className="select" value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)}>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} Plan ({p.features.length} features · {p.limits.doctors})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Account Status</label>
                  <select className="select" value={status} onChange={(e) => setStatus(e.target.value as ClientTenant["status"])}>
                    <option value="Active">Active</option>
                    <option value="Trial">Trial (14 Days)</option>
                    <option value="Pending">Pending Approval</option>
                  </select>
                </div>
              </div>

              <div
                style={{
                  background: "#F6F7FF",
                  border: "1.5px solid #D6E5F0",
                  borderRadius: "14px",
                  padding: "16px 18px",
                  marginTop: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <h4 style={{ fontSize: 14, color: "var(--primary-dark)", margin: 0 }}>
                    3. Separate Isolated Database Configuration
                  </h4>
                  <span className="sa-db-pill">Dedicated DB</span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Database Engine</label>
                    <select
                      className="select"
                      value={dbEngine}
                      onChange={(e) => {
                        const eng = e.target.value as ClientDatabaseConfig["dbEngine"];
                        setDbEngine(eng);
                        setCustomDbHost(
                          eng.includes("PostgreSQL")
                            ? "pg-cluster-01.appointify.internal"
                            : "db-node-01.appointify.internal"
                        );
                      }}
                    >
                      <option value="MySQL 8.0 (Isolated Schema)">MySQL 8.0 (Isolated Schema)</option>
                      <option value="PostgreSQL 16 (Dedicated DB)">PostgreSQL 16 (Dedicated DB)</option>
                    </select>
                  </div>

                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Dedicated Database Name *</label>
                    <input
                      className="input"
                      placeholder="appointify_db_apexcare"
                      value={customDbName}
                      onChange={(e) => setCustomDbName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 0.6fr", gap: 12 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>DB Cluster Host</label>
                    <input className="input" value={customDbHost} onChange={(e) => setCustomDbHost(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Port</label>
                    <input className="input" readOnly value={dbEngine.includes("PostgreSQL") ? "5432" : "3306"} />
                  </div>
                </div>

                <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "10px 0 0" }}>
                  Provisions 13 isolated clinical tables in a dedicated local DB namespace for this client.
                </p>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                >
                  Create Client &amp; Provision Separate DB
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Inspect Database Modal */}
      {inspectDbClient && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 130 }}>
          <section className="modal-card" role="dialog" aria-modal="true" style={{ maxWidth: "620px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Isolated Tenant Database
                </span>
                <h2 style={{ margin: "2px 0 0" }}>{inspectDbClient.database.dbName}</h2>
              </div>
              <button type="button" onClick={() => setInspectDbClient(null)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <div style={{ paddingTop: 18 }}>
              <div className="clinic-status-box" style={{ marginBottom: 16 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
                  <div><strong>Client:</strong> {inspectDbClient.clinicName}</div>
                  <div><strong>Isolation Mode:</strong> {inspectDbClient.database.isolationMode}</div>
                  <div><strong>Engine:</strong> {inspectDbClient.database.dbEngine}</div>
                  <div><strong>Host:</strong> {inspectDbClient.database.dbHost}:{inspectDbClient.database.dbPort}</div>
                  <div><strong>DB User:</strong> {inspectDbClient.database.dbUsername}</div>
                  <div><strong>Secret:</strong> {inspectDbClient.database.dbPasswordMasked}</div>
                  <div><strong>Local Namespace:</strong> <code>{inspectDbClient.database.localDataNamespace}</code></div>
                  <div><strong>Provisioned:</strong> {inspectDbClient.database.provisionedAt}</div>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <strong style={{ fontSize: 13, color: "var(--primary-dark)", display: "block", marginBottom: 8 }}>
                  Connection String Preview
                </strong>
                <div
                  style={{
                    background: "#0B1F3A",
                    color: "#FFFFFF",
                    padding: "12px 14px",
                    borderRadius: 10,
                    fontSize: 12.5,
                    fontFamily: "monospace",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    wordBreak: "break-all",
                  }}
                >
                  <span>
                    {inspectDbClient.database.dbEngine.includes("PostgreSQL") ? "postgresql" : "mysql"}://{inspectDbClient.database.dbUsername}:***@{inspectDbClient.database.dbHost}:{inspectDbClient.database.dbPort}/{inspectDbClient.database.dbName}
                  </span>
                  <button
                    type="button"
                    className="btn-reload"
                    style={{ padding: "5px 10px", fontSize: 11.5, flexShrink: 0 }}
                    onClick={() => notify("Copied connection string to clipboard")}
                  >
                    <IconCopy size={12} />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div>
                <strong style={{ fontSize: 13, color: "var(--primary-dark)", display: "block", marginBottom: 8 }}>
                  Migrated Tenant Tables ({inspectDbClient.database.tablesProvisioned.length})
                </strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {inspectDbClient.database.tablesProvisioned.map((tbl) => (
                    <span key={tbl} className="reason-pill" style={{ fontSize: 12 }}>
                      ✓ {tbl}
                    </span>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: "var(--primary)", color: "#fff", border: "none" }}
                  onClick={() => setInspectDbClient(null)}
                >
                  Done
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
