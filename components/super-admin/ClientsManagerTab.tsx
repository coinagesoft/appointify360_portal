"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ClientTenant,
  ClientDatabaseConfig,
  DynamicPlan,
  ExistingFeatureKey,
  EXISTING_FEATURES,
  getClientFeatureKeys,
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
import ClientOperationsModal from "@/components/super-admin/ClientOperationsModal";

interface ClientsManagerTabProps {
  clients: ClientTenant[];
  plans: DynamicPlan[];
  activeClientId: string;
  onAddClient: (client: ClientTenant, clinicAdminPassword: string) => Promise<void>;
  onUpdateClient: (updated: ClientTenant) => void;
  onDeleteClient: (id: string) => void;
  onLaunchClientPortal: (client: ClientTenant) => void;
}

function subscriptionAccessExpired(client: ClientTenant) {
  const subscription = client.subscription;
  if (!subscription) return false;
  const today = new Date().toISOString().slice(0, 10);
  const pastGrace = (value?: string) => {
    if (!value) return true;
    const date = new Date(value + "T00:00:00Z");
    if (Number.isNaN(date.getTime())) return true;
    date.setUTCDate(date.getUTCDate() + Math.max(0, subscription.gracePeriodDays || 0));
    return date.toISOString().slice(0, 10) < today;
  };
  if (subscription.state === "cancelled") return !subscription.periodEndsAt || subscription.periodEndsAt < today;
  if (subscription.state === "trial") return pastGrace(subscription.trialEndsAt);
  if (subscription.periodEndsAt && subscription.periodEndsAt < today) return pastGrace(subscription.periodEndsAt);
  if (subscription.state === "past_due" || subscription.paymentStatus === "overdue") return pastGrace(subscription.periodEndsAt);
  return false;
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
  const [healthCheck, setHealthCheck] = useState<{ status: string; latencyMs: number; tableCount?: number; sizeBytes?: number; checkedAt: string; error?: string } | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [operationsClient, setOperationsClient] = useState<ClientTenant | null>(null);
  const [featureEditorClientId, setFeatureEditorClientId] = useState<string | null>(null);
  const [featureSearch, setFeatureSearch] = useState("");
  const [toast, setToast] = useState("");

  // Add client form state
  const [clinicName, setClinicName] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [specialty, setSpecialty] = useState("General & Multispeciality");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [clinicAdminPassword, setClinicAdminPassword] = useState("");
  const [city, setCity] = useState("Pune");
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id || "plan-solo");
  const [status, setStatus] = useState<ClientTenant["status"]>("Active");

  // Separate DB configuration state
  const [dbEngine, setDbEngine] = useState<ClientDatabaseConfig["dbEngine"]>("MySQL 8.0 (Isolated Schema)");
  const [customDbName, setCustomDbName] = useState("");
  const [customDbHost, setCustomDbHost] = useState("");
  const [customDbUsername, setCustomDbUsername] = useState("");
  const [customDbPassword, setCustomDbPassword] = useState("");
  const [creatingClient, setCreatingClient] = useState(false);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  const runHealthCheck = useCallback(async (client: ClientTenant) => {
    setCheckingHealth(true);
    setHealthCheck(null);
    try {
      const response = await fetch("/api/super-admin/clients/health?clientId=" + encodeURIComponent(client.id), { cache: "no-store" });
      const result = await response.json();
      setHealthCheck(result);
    } catch {
      setHealthCheck({ status: "unhealthy", latencyMs: 0, checkedAt: new Date().toISOString(), error: "Could not reach the health check API." });
    } finally { setCheckingHealth(false); }
  }, []);

  useEffect(() => {
    if (inspectDbClient) void runHealthCheck(inspectDbClient);
    else setHealthCheck(null);
  }, [inspectDbClient?.id, runHealthCheck]);

  function openFeatureDrawer(clientId: string) {
    setFeatureSearch("");
    setFeatureEditorClientId(clientId);
  }

  function closeFeatureDrawer() {
    setFeatureEditorClientId(null);
  }

  // Close drawer with Escape and lock page scroll while it is open
  useEffect(() => {
    if (!featureEditorClientId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFeatureEditorClientId(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [featureEditorClientId]);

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
    if (!customDbUsername || customDbUsername.startsWith("tenant_")) {
      setCustomDbUsername(clean ? `tenant_${clean}` : "");
    }
  }

  function toggleClientFeature(client: ClientTenant, feature: ExistingFeatureKey, enabled: boolean) {
    const plan = plans.find((item) => item.id === client.planId);
    const isInPlan = Boolean(plan?.features.includes(feature));
    const current = client.featureOverrides || { enabled: [], disabled: [] };
    const enabledOverrides = current.enabled.filter((key) => key !== feature);
    const disabledOverrides = current.disabled.filter((key) => key !== feature);
    if (enabled && !isInPlan) enabledOverrides.push(feature);
    if (!enabled && isInPlan) disabledOverrides.push(feature);
    onUpdateClient({
      ...client,
      featureOverrides: { enabled: enabledOverrides, disabled: disabledOverrides },
    });
    const featureLabel = EXISTING_FEATURES.find((item) => item.key === feature)?.shortLabel || feature;
    notify(`${featureLabel} ${enabled ? "enabled" : "disabled"} for ${client.clinicName}`);
  }

  function resetClientFeatures(client: ClientTenant) {
    onUpdateClient({ ...client, featureOverrides: { enabled: [], disabled: [] } });
    notify(`${client.clinicName} now uses the plan's default features`);
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicName.trim() || !doctorName.trim() || !email.trim() || !clinicAdminPassword.trim() || !customDbHost.trim() || !customDbUsername.trim() || !customDbPassword.trim()) return;

    const newId = `CLT-${globalThis.crypto.randomUUID()}`;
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
      email: email.trim().toLowerCase(),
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
      database: {
        ...provisionedDb,
        dbHost: customDbHost.trim(),
        dbUsername: customDbUsername.trim(),
        dbPassword: customDbPassword,
        dbPasswordMasked: "••••••••",
      },
    };

    setCreatingClient(true);
    try {
      await onAddClient(newClient, clinicAdminPassword);
      setShowAddModal(false);
      notify(`Client "${newClient.clinicName}" and clinic admin account created`);

      setClinicName("");
      setDoctorName("");
      setPhone("");
      setEmail("");
      setClinicAdminPassword("");
      setSubdomain("");
      setCustomDomain("");
      setCustomDbName("");
      setCustomDbHost("");
      setCustomDbUsername("");
      setCustomDbPassword("");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create clinic and admin account");
    } finally {
      setCreatingClient(false);
      setCustomDbPassword("");
      setClinicAdminPassword("");
    }
  }

  const activeCount = clients.filter((c) => c.status === "Active").length;
  const totalStorageMb = clients.reduce((sum, c) => sum + c.database.storageUsedMb, 0).toFixed(1);

  // Drawer data (derived live from props so toggles update instantly)
  const drawerClient = featureEditorClientId ? clients.find((c) => c.id === featureEditorClientId) || null : null;
  const drawerPlan = drawerClient ? plans.find((p) => p.id === drawerClient.planId) || plans[0] : undefined;
  const drawerEnabled = drawerClient ? getClientFeatureKeys(drawerClient, drawerPlan) : [];
  const drawerOverrideCount = drawerClient
    ? EXISTING_FEATURES.filter(
        (f) => drawerEnabled.includes(f.key) !== Boolean(drawerPlan?.features.includes(f.key))
      ).length
    : 0;

  const drawerGroups = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    const list = EXISTING_FEATURES.filter((f) => {
      if (!q) return true;
      return f.label.toLowerCase().includes(q) || f.shortLabel.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
    });
    const map = new Map<string, typeof EXISTING_FEATURES>();
    list.forEach((f) => {
      const arr = map.get(f.category) || [];
      arr.push(f);
      map.set(f.category, arr as typeof EXISTING_FEATURES);
    });
    return Array.from(map.entries());
  }, [featureSearch]);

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
              Platform records are centralized; clinic data stays in its clinic database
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
                  const accessExpired = subscriptionAccessExpired(client);
                  const effectiveFeatures = getClientFeatureKeys(client, assignedPlan);
                  const isDrawerOpenForRow = featureEditorClientId === client.id;

                  return (
                    <tr key={client.id} className={isDrawerOpenForRow ? "sa-row-selected" : ""}>
                      <td>
                        <div className="cell-patient" style={{ gap: 3 }}>
                          <div className="patient-name-row">
                            <button
                              type="button"
                              className="sa-clinic-link"
                              title="Open feature access"
                              onClick={() => openFeatureDrawer(client.id)}
                            >
                              {client.clinicName}
                            </button>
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
                            {client.subdomain ? `${client.subdomain}.appointify.in` : "No subdomain"}
                          </strong>
                          <span className="patient-meta" style={{ color: "#44476A" }}>
                            {client.phone}
                          </span>
                          <span className="patient-email">{client.email}</span>
                        </div>
                      </td>

                      <td>
                        <div className="cell-patient" style={{ gap: 5 }}>
                          <span className="sa-db-pill">{client.database.dbName}</span>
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
                        {accessExpired && <small style={{ color: "#b42318", fontWeight: 700 }}>Subscription expired · portal access paused</small>}
                      </td>

                      <td>
                        <div className="cell-actions-wrap">
                          <button type="button" className="action-pill action-pill-notes" style={{ width: "auto", padding: "0 12px" }} onClick={() => setOperationsClient(client)}>
                            <span>Manage</span>
                          </button>
                          <button
                            type="button"
                            className="action-pill action-pill-notes"
                            style={{ width: "auto", padding: "0 12px" }}
                            title="Manage the features enabled for this clinic"
                            onClick={() => openFeatureDrawer(client.id)}
                          >
                            <span>Features ({effectiveFeatures.length})</span>
                          </button>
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
                              router.push("/admin");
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
                                  if (featureEditorClientId === client.id) closeFeatureDrawer();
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

      {/* Feature Access Drawer (opens from the right) */}
      {drawerClient && (
        <div className="sa-drawer-backdrop" onClick={closeFeatureDrawer} role="presentation">
          <aside
            className="sa-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Feature access for ${drawerClient.clinicName}`}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="sa-drawer-head">
              <div className="sa-drawer-title">
                <span className="sa-drawer-kicker">Feature access</span>
                <h2>{drawerClient.clinicName}</h2>
                <div className="sa-drawer-meta">
                  <span className="sa-drawer-plan">{drawerPlan?.name || "No"} plan</span>
                  <span>{drawerEnabled.length} of {EXISTING_FEATURES.length} enabled</span>
                  {drawerOverrideCount > 0 && (
                    <span className="sa-drawer-custom">{drawerOverrideCount} custom</span>
                  )}
                </div>
              </div>
              <button type="button" className="sa-drawer-close" onClick={closeFeatureDrawer} aria-label="Close">
                <IconCross size={18} />
              </button>
            </header>

            <div className="sa-drawer-search">
              <input
                className="admin-search-input"
                placeholder="Search features..."
                value={featureSearch}
                onChange={(e) => setFeatureSearch(e.target.value)}
              />
            </div>

            <div className="sa-drawer-body">
              {drawerGroups.length === 0 ? (
                <div className="widget-empty-note">No features match your search.</div>
              ) : (
                drawerGroups.map(([category, features]) => (
                  <section key={category} className="sa-drawer-group">
                    <h3>{category}</h3>
                    {features.map((feature) => {
                      const inPlan = Boolean(drawerPlan?.features.includes(feature.key));
                      const checked = drawerEnabled.includes(feature.key);
                      const isOverride = checked !== inPlan;
                      return (
                        <label key={feature.key} className={`sa-drawer-item ${checked ? "is-on" : ""}`}>
                          <span className="sa-drawer-item-copy">
                            <strong>{feature.shortLabel}</strong>
                            <small className={isOverride ? "is-override" : ""}>
                              {isOverride ? (checked ? "Added for this clinic" : "Turned off for this clinic") : inPlan ? "Included in plan" : "Not in plan"}
                            </small>
                          </span>
                          <input
                            type="checkbox"
                            className="sa-switch-input"
                            checked={checked}
                            onChange={(e) => toggleClientFeature(drawerClient, feature.key, e.target.checked)}
                          />
                          <span className="sa-switch" aria-hidden="true" />
                        </label>
                      );
                    })}
                  </section>
                ))
              )}
            </div>

            <footer className="sa-drawer-foot">
              <p>Changes apply only to this clinic and do not change the shared plan.</p>
              <div className="sa-drawer-foot-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={drawerOverrideCount === 0}
                  onClick={() => resetClientFeatures(drawerClient)}
                >
                  Reset to plan
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                  onClick={closeFeatureDrawer}
                >
                  Done
                </button>
              </div>
            </footer>
          </aside>
        </div>
      )}

      {/* Add Client + Provision Separate DB Modal */}
      {showAddModal && (
        <div className="sa-modal-backdrop" role="presentation">
          <form
            className="sa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sa-add-client-title"
            onSubmit={handleCreateClient}
          >
            <header className="sa-modal-head">
              <div>
                <h2 id="sa-add-client-title">Add new client</h2>
                <p>Create a clinic account and give it its own database.</p>
              </div>
              <button type="button" className="sa-drawer-close" onClick={() => setShowAddModal(false)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </header>

            <div className="sa-modal-body">
              <section className="sa-form-section">
                <div className="sa-form-section-head">
                  <span className="sa-step">1</span>
                  <div>
                    <h3>Clinic and owner</h3>
                    <p>Who the account belongs to.</p>
                  </div>
                </div>
                <div className="sa-form-grid cols-2">
                  <label className="sa-field">
                    <span>Clinic name <b>*</b></span>
                    <input className="sa-input" placeholder="Apex Care Hospital" value={clinicName} onChange={(e) => setClinicName(e.target.value)} required />
                  </label>
                  <label className="sa-field">
                    <span>Primary doctor / owner <b>*</b></span>
                    <input className="sa-input" placeholder="Dr. Sneha Kulkarni" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} required />
                  </label>
                </div>
                <div className="sa-form-grid cols-3">
                  <label className="sa-field">
                    <span>Specialty</span>
                    <input className="sa-input" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
                  </label>
                  <label className="sa-field">
                    <span>Phone</span>
                    <input className="sa-input" placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </label>
                  <label className="sa-field">
                    <span>City</span>
                    <input className="sa-input" value={city} onChange={(e) => setCity(e.target.value)} />
                  </label>
                </div>
                <div className="sa-form-grid cols-3">
                  <label className="sa-field">
                    <span>Clinic admin login email <b>*</b></span>
                    <input className="sa-input" type="email" autoComplete="username" placeholder="admin@clinic.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </label>
                  <label className="sa-field">
                    <span>Subdomain <em>optional</em></span>
                    <input className="sa-input" placeholder="apexcare" value={subdomain} onChange={(e) => handleSubdomainChange(e.target.value)} />
                    <small>{subdomain ? `${subdomain}.appointify.in` : "A unique database name will be generated if omitted"}</small>
                  </label>
                  <label className="sa-field">
                    <span>Custom domain <em>optional</em></span>
                    <input className="sa-input" placeholder="apexcare.in" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} />
                  </label>
                </div>
                <div className="sa-form-grid cols-2">
                  <label className="sa-field">
                    <span>Initial clinic admin password <b>*</b></span>
                    <input className="sa-input" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" value={clinicAdminPassword} onChange={(e) => setClinicAdminPassword(e.target.value)} required />
                    <small>Hashed and saved only in this clinic's database.</small>
                  </label>
                </div>
              </section>

              <section className="sa-form-section">
                <div className="sa-form-section-head">
                  <span className="sa-step">2</span>
                  <div>
                    <h3>Plan and status</h3>
                    <p>Decides which features the clinic can use.</p>
                  </div>
                </div>
                <div className="sa-form-grid cols-plan">
                  <label className="sa-field">
                    <span>Assigned plan</span>
                    <select className="sa-input" value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)}>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} plan: {p.features.length} features, {p.limits.doctors}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sa-field">
                    <span>Account status</span>
                    <select className="sa-input" value={status} onChange={(e) => setStatus(e.target.value as ClientTenant["status"])}>
                      <option value="Active">Active</option>
                      <option value="Trial">Trial (14 days)</option>
                      <option value="Pending">Pending approval</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="sa-form-section sa-form-section-db">
                <div className="sa-form-section-head">
                  <span className="sa-step">3</span>
                  <div>
                    <h3>Separate database</h3>
                    <p>Provisions 13 clinical tables in a dedicated namespace.</p>
                  </div>
                  <span className="sa-db-pill">Dedicated DB</span>
                </div>
                <div className="sa-form-grid cols-2">
                  <label className="sa-field">
                    <span>Database engine</span>
                    <input className="sa-input" value={dbEngine} readOnly />
                  </label>
                  <label className="sa-field">
                    <span>Database name <em>optional</em></span>
                    <input className="sa-input" placeholder={subdomain ? `appointify_db_${subdomain}` : "Generated for this client"} value={customDbName} onChange={(e) => setCustomDbName(e.target.value)} />
                  </label>
                  <label className="sa-field">
                    <span>Database username <b>*</b></span>
                    <input className="sa-input" placeholder={subdomain ? `tenant_${subdomain}` : "MySQL username"} value={customDbUsername} onChange={(e) => setCustomDbUsername(e.target.value)} required />
                  </label>
                  <label className="sa-field sa-field-wide">
                    <span>Database password <b>*</b></span>
                    <input
                      className="sa-input"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Enter the client database password"
                      value={customDbPassword}
                      onChange={(e) => setCustomDbPassword(e.target.value)}
                      required
                    />
                    <small>Encrypted before it is stored in the platform database.</small>
                  </label>
                </div>
                <div className="sa-form-grid cols-host">
                  <label className="sa-field">
                    <span>Database host <b>*</b></span>
                    <input className="sa-input" placeholder="db.example.com" value={customDbHost} onChange={(e) => setCustomDbHost(e.target.value)} required />
                  </label>
                  <label className="sa-field">
                    <span>Port</span>
                    <input className="sa-input" readOnly value={dbEngine.includes("PostgreSQL") ? "5432" : "3306"} />
                  </label>
                </div>
              </section>
            </div>

            <footer className="sa-modal-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                disabled={creatingClient}
              >
                {creatingClient ? "Creating clinic and admin…" : "Create client and admin"}
              </button>
            </footer>
          </form>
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
              <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="btn-reload" onClick={() => runHealthCheck(inspectDbClient)} disabled={checkingHealth}>{checkingHealth ? "Checking…" : "Check database health and usage"}</button>
                <a className="btn-reload" href={"/api/super-admin/clients/backup?clientId=" + encodeURIComponent(inspectDbClient.id)} style={{ textDecoration: "none" }}>Download SQL backup</a>
                {healthCheck && <span role="status" style={{ color: healthCheck.status === "healthy" ? "#067647" : "#b42318", fontSize: 13 }}>
                  {healthCheck.status === "healthy" ? `Healthy · ${healthCheck.latencyMs} ms · ${healthCheck.tableCount} tables · ${(healthCheck.sizeBytes! / 1024 / 1024).toFixed(2)} MB` : healthCheck.error}
                </span>}
              </div>
              <div className="clinic-status-box" style={{ marginBottom: 16 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
                  <div><strong>Client:</strong> {inspectDbClient.clinicName}</div>
                  <div><strong>Isolation Mode:</strong> {inspectDbClient.database.isolationMode}</div>
                  <div><strong>Engine:</strong> {inspectDbClient.database.dbEngine}</div>
                  <div><strong>Host:</strong> {inspectDbClient.database.dbHost}:{inspectDbClient.database.dbPort}</div>
                  <div><strong>DB User:</strong> {inspectDbClient.database.dbUsername}</div>
                  <div><strong>Database password:</strong> {inspectDbClient.database.dbPasswordMasked}</div>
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
      {operationsClient && <ClientOperationsModal
        key={operationsClient.id}
        client={clients.find((item) => item.id === operationsClient.id) || operationsClient}
        onClose={() => setOperationsClient(null)}
        onUpdateClient={onUpdateClient}
      />}
    </div>
  );
}
