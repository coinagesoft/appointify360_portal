"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import {
  ClientTenant,
  DynamicPlan,
  DEFAULT_DYNAMIC_PLANS,
  DEFAULT_CORE_FEATURE_KEYS,
  ExistingFeatureKey,
  setActiveTenantClient,
} from "@/lib/super-admin-store";
import ClientsManagerTab from "@/components/super-admin/ClientsManagerTab";
import PlansManagerTab from "@/components/super-admin/PlansManagerTab";
import ClinicUsersTab from "@/components/super-admin/ClinicUsersTab";
import ClinicUserRequests from "@/components/super-admin/ClinicUserRequests";
import AuditLogTab from "@/components/super-admin/AuditLogTab";
import {
  IconUsers,
  IconOverview,
  IconExternalLink,
} from "@/components/admin/AdminIcons";

const loginFont = Bricolage_Grotesque({ subsets: ["latin"] });

export default function SuperAdminPage() {
  const [activeTab, setActiveTab] = useState<"clients" | "plans" | "users" | "requests" | "audit">("clients");
  const [clients, setClients] = useState<ClientTenant[]>([]);
  const clientsRef = useRef<ClientTenant[]>([]);
  const stateWriteQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [plans, setPlans] = useState<DynamicPlan[]>(DEFAULT_DYNAMIC_PLANS);
  const [coreFeatureKeys, setCoreFeatureKeys] = useState<ExistingFeatureKey[]>(DEFAULT_CORE_FEATURE_KEYS);
  const [activeClientId, setActiveClientId] = useState<string>("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [dataError, setDataError] = useState("");

  useEffect(() => { clientsRef.current = clients; }, [clients]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const response = await fetch("/api/super-admin/state", { cache: "no-store" });
        if (!alive) return;
        if (response.status === 401) { setAuthenticated(false); return; }
        if (!response.ok) throw new Error("Could not load central platform data.");
        setAuthenticated(true);
        const state = await response.json();
        if (!state.initialized) {
          const parseLegacy = <T,>(key: string, fallback: T): T => {
            try {
              const raw = localStorage.getItem(key);
              return raw ? JSON.parse(raw) as T : fallback;
            } catch { return fallback; }
          };
          const legacyPlans = parseLegacy<DynamicPlan[]>("appointify_sa_plans_v1", DEFAULT_DYNAMIC_PLANS);
          const legacyClients = parseLegacy<ClientTenant[]>("appointify_sa_clients_v1", []);
          const bootstrap = await fetch("/api/super-admin/state", {
            method: "PUT", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              plans: legacyPlans.length ? legacyPlans : DEFAULT_DYNAMIC_PLANS,
              clients: legacyClients,
              bootstrap: true,
            }),
          });
          if (!bootstrap.ok) throw new Error("Could not initialize central platform data.");
          const saved = await bootstrap.json();
          setPlans(saved.plans);
          setClients(saved.clients);
          setCoreFeatureKeys(saved.coreFeatureKeys || DEFAULT_CORE_FEATURE_KEYS);
        } else {
          setPlans(state.plans);
          setClients(state.clients);
          setCoreFeatureKeys(state.coreFeatureKeys || DEFAULT_CORE_FEATURE_KEYS);
        }
      } catch (error) {
        if (alive) setDataError(error instanceof Error ? error.message : "Could not load platform data.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [authenticated]);

  async function persistState(nextPlans: DynamicPlan[], nextClients: ClientTenant[]): Promise<ClientTenant[]> {
    const save = async () => {
      const response = await fetch("/api/super-admin/state", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plans: nextPlans, clients: nextClients }),
      });
      if (response.status === 401) { setAuthenticated(false); throw new Error("Your Super Admin session expired. Sign in again."); }
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Could not save platform data.");
      }
      const body = await response.json();
      setDataError("");
      return Array.isArray(body.clients) ? body.clients as ClientTenant[] : nextClients;
    };
    const queuedSave = stateWriteQueue.current.then(save, save);
    stateWriteQueue.current = queuedSave.catch(() => undefined);
    return queuedSave;
  }

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setAuthError("");
    try {
      const response = await fetch("/api/super-admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Sign-in failed.");
      setPassword("");
      setLoading(true);
      setAuthenticated(true);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-in failed.");
    }
  }

  async function handleLogout() {
    await fetch("/api/super-admin/login", { method: "DELETE" });
    setAuthenticated(false);
  }

  if (!authenticated) {
    return (
      <div className={`sa-login-page ${loginFont.className}`}>
        <Link href="/" className="sa-login-brand">
          <span className="sa-login-mark"><img src="/logoAppointify.png" alt="" /></span>
          <span>Appointify</span>
        </Link>
        <main className="sa-login-ticket">
          <div className="sa-login-stub" aria-hidden="true">
            <div>
              <p className="sa-login-stub-label">Platform access</p>
              <div className="sa-login-digit">360</div>
            </div>
            <p className="sa-login-stub-copy">Manage clinic plans and platform settings securely.</p>
          </div>
          <div className="sa-login-tear" aria-hidden="true" />
          <form className="sa-login-body" onSubmit={handleLogin}>
            <h1>Welcome back</h1>
            <p className="sa-login-subtitle">Sign in to manage Appointify 360.</p>
            {authError && <div className="sa-login-error" role="alert">{authError}</div>}
            <div className="sa-login-field">
              <label htmlFor="super-admin-password">Super Admin password</label>
              <div className="sa-login-input-wrap">
                <input
                  id="super-admin-password"
                  className="sa-login-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  placeholder="Enter your password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button type="button" className="sa-login-eye" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <button className="sa-login-submit" type="submit" disabled={loading}>
              {loading && <span className="sa-login-spinner" aria-hidden="true" />}
              {loading ? "Signing in..." : "Sign in"}
            </button>
            <p className="sa-login-foot">Platform Owner <span>·</span> Super Admin Console</p>
          </form>
        </main>
      </div>
    );
  }

  async function handleSavePlans(nextPlans: DynamicPlan[]) {
    const validIds = new Set(nextPlans.map((p) => p.id));
    const fallbackPlanId = nextPlans[0]?.id || "";
    const fixedClients = clients.map((c) => validIds.has(c.planId) ? c : { ...c, planId: fallbackPlanId });
    try {
      const savedClients = await persistState(nextPlans, fixedClients);
      setPlans(nextPlans);
      clientsRef.current = savedClients;
      setClients(savedClients);
    } catch (error) { setDataError(error instanceof Error ? error.message : "Could not save plans."); }
  }

  async function handleSaveCoreFeatureKeys(nextKeys: ExistingFeatureKey[]) {
    const response = await fetch("/api/super-admin/feature-classification", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coreFeatureKeys: nextKeys }),
    });
    if (response.status === 401) { setAuthenticated(false); throw new Error("Your Super Admin session expired. Sign in again."); }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not save feature classifications.");
    setCoreFeatureKeys(result.coreFeatureKeys || nextKeys);
    setDataError("");
  }

  async function handleAddClient(newClient: ClientTenant, clinicAdminPassword: string) {
    const response = await fetch("/api/super-admin/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client: newClient, clinicAdminPassword }),
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) { setAuthenticated(false); throw new Error("Your Super Admin session expired. Sign in again."); }
    if (!response.ok || !result.client) throw new Error(result.error || "Could not add the clinic.");
    const next = [result.client as ClientTenant, ...clientsRef.current.filter((client) => client.id !== newClient.id)];
    clientsRef.current = next;
    setClients(next);
  }

  async function handleUpdateClient(updated: ClientTenant) {
    const next = clientsRef.current.map((c) => c.id === updated.id ? updated : c);
    clientsRef.current = next;
    setClients(next);
    try {
      const savedClients = await persistState(plans, next);
      clientsRef.current = savedClients;
      setClients(savedClients);
      const savedClient = savedClients.find((client) => client.id === updated.id);
      if (savedClient && updated.id === activeClientId) setActiveTenantClient(savedClient, plans);
    } catch (error) { setDataError(error instanceof Error ? error.message : "Could not update the clinic."); }
  }

  async function handleDeleteClient(id: string) {
    const next = clients.filter((c) => c.id !== id);
    try {
      const savedClients = await persistState(plans, next);
      clientsRef.current = savedClients;
      setClients(savedClients);
    }
    catch (error) { setDataError(error instanceof Error ? error.message : "Could not remove the clinic."); }
  }

  function handleLaunchClientPortal(client: ClientTenant) {
    setActiveClientId(client.id);
    setActiveTenantClient(client, plans);
  }

  if (loading) return <div className="super-admin-loading">Loading platform records…</div>;
  if (dataError) return <main className="super-admin-loading" role="alert"><p>{dataError}</p><button type="button" onClick={() => window.location.reload()}>Retry</button></main>;

  return (
    <div className="admin-portal-wrapper super-admin-shell">
      {/* Topbar */}
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-topbar-left" style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <Link href="/" className="admin-brand-link super-admin-brand-link" title="Appointify 360 home">
              <span className="brand-mark super-admin-brand-mark">
                <img src="/logoAppointify.png" alt="Appointify logo" />
              </span>
              <span className="super-admin-brand-copy">
                <strong>Appointify <em>360</em></strong>
                <span className="super-admin-brand-caption">Super Admin Console</span>
              </span>
            </Link>

            <span
              className="admin-role-pill"
              style={{
                background: "rgba(0, 180, 255, 0.2)",
                border: "1px solid rgba(0, 180, 255, 0.5)",
                color: "#BAE6FD",
                borderRadius: 20,
                padding: "5px 12px",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              ⚡ Platform Owner / Super Admin
            </span>
          </div>

          <div className="admin-topbar-right" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Link href="/" className="btn-portal-view">
              <IconExternalLink size={14} />
              <span>Public Plans</span>
            </Link>
            <Link
              href="/admin"
              className="btn-quick-leave"
              style={{ textDecoration: "none" }}
            >
              <span>Open Clinic Portal →</span>
            </Link>
           <button
  type="button"
  className="btn-portal-view"
  onClick={handleLogout}
  style={{
    background: "rgba(255, 255, 255, 0.08)",
    border: "1px solid rgba(255, 255, 255, 0.35)",
    color: "#FFFFFF",
    font: "inherit",
    fontWeight: 700,
    cursor: "pointer",
  }}
>
  Sign out
</button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="admin-nav-tabs" aria-label="Super Admin navigation">
        <div className="container nav-tabs-container">
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "clients" ? "active" : ""}`}
            onClick={() => setActiveTab("clients")}
          >
            <span className="nav-icon"><IconUsers size={18} /></span>
            <span>Clients &amp; Separate Databases</span>
            <span className="tab-counter">{clients.length}</span>
          </button>

          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "plans" ? "active" : ""}`}
            onClick={() => setActiveTab("plans")}
          >
            <span className="nav-icon"><IconOverview size={18} /></span>
            <span>Dynamic Plans &amp; Feature Matrix</span>
            <span className="tab-counter counter-amber">{plans.length}</span>
          </button>

          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            <span className="nav-icon"><IconUsers size={18} /></span>
            <span>Clinic Users</span>
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "requests" ? "active" : ""}`}
            onClick={() => setActiveTab("requests")}
          >
            <span className="nav-icon"><IconUsers size={18} /></span>
            <span>Staff Requests</span>
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "audit" ? "active" : ""}`}
            onClick={() => setActiveTab("audit")}
          >
            <span className="nav-icon"><IconOverview size={18} /></span>
            <span>Audit Activity</span>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="admin-main-container">
        {dataError && <div className="super-admin-data-error" role="alert">{dataError}</div>}
        {activeTab === "clients" ? (
          <ClientsManagerTab
            clients={clients}
            plans={plans}
            activeClientId={activeClientId}
            onAddClient={handleAddClient}
            onUpdateClient={handleUpdateClient}
            onDeleteClient={handleDeleteClient}
            onLaunchClientPortal={handleLaunchClientPortal}
          />
        ) : activeTab === "plans" ? (
          <PlansManagerTab
            plans={plans}
            onSavePlans={handleSavePlans}
            coreFeatureKeys={coreFeatureKeys}
            onSaveCoreFeatureKeys={handleSaveCoreFeatureKeys}
          />
        ) : activeTab === "users" ? (
          <ClinicUsersTab clients={clients} plans={plans} />
        ) : activeTab === "requests" ? (
          <ClinicUserRequests />
        ) : (
          <AuditLogTab />
        )}
      </main>
    </div>
  );
}
