"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ClientTenant,
  DynamicPlan,
  DEFAULT_CLIENTS,
  DEFAULT_DYNAMIC_PLANS,
  loadSuperAdminState,
  saveSuperAdminClients,
  saveSuperAdminPlans,
  setActiveTenantClient,
} from "@/lib/super-admin-store";
import ClientsManagerTab from "@/components/super-admin/ClientsManagerTab";
import PlansManagerTab from "@/components/super-admin/PlansManagerTab";
import {
  IconUsers,
  IconOverview,
  IconExternalLink,
} from "@/components/admin/AdminIcons";

export default function SuperAdminPage() {
  const [activeTab, setActiveTab] = useState<"clients" | "plans">("clients");
  const [clients, setClients] = useState<ClientTenant[]>(DEFAULT_CLIENTS);
  const [plans, setPlans] = useState<DynamicPlan[]>(DEFAULT_DYNAMIC_PLANS);
  const [activeClientId, setActiveClientId] = useState<string>(DEFAULT_CLIENTS[1].id);

  useEffect(() => {
    const sync = () => {
      const state = loadSuperAdminState();
      setClients(state.clients);
      setPlans(state.plans);
      setActiveClientId(state.activeClientId);
    };
    sync();
    window.addEventListener("appointify:superadmin-updated", sync);
    return () => window.removeEventListener("appointify:superadmin-updated", sync);
  }, []);

  function handleSavePlans(nextPlans: DynamicPlan[]) {
    setPlans(nextPlans);
    saveSuperAdminPlans(nextPlans);

    // Ensure no client points to a deleted plan
    const validIds = new Set(nextPlans.map((p) => p.id));
    const fallbackPlanId = nextPlans[0]?.id || "";
    const fixedClients = clients.map((c) =>
      validIds.has(c.planId) ? c : { ...c, planId: fallbackPlanId }
    );
    if (JSON.stringify(fixedClients) !== JSON.stringify(clients)) {
      setClients(fixedClients);
      saveSuperAdminClients(fixedClients);
    }
  }

  function handleAddClient(newClient: ClientTenant) {
    const next = [newClient, ...clients];
    setClients(next);
    saveSuperAdminClients(next);
  }

  function handleUpdateClient(updated: ClientTenant) {
    const next = clients.map((c) => (c.id === updated.id ? updated : c));
    setClients(next);
    saveSuperAdminClients(next);

    if (updated.id === activeClientId) {
      setActiveTenantClient(updated, plans);
    }
  }

  function handleDeleteClient(id: string) {
    const next = clients.filter((c) => c.id !== id);
    setClients(next);
    saveSuperAdminClients(next);
  }

  function handleLaunchClientPortal(client: ClientTenant) {
    setActiveClientId(client.id);
    setActiveTenantClient(client, plans);
  }

  return (
    <div className="admin-portal-wrapper">
      {/* Topbar */}
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-topbar-left" style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <Link href="/" className="admin-brand-link" title="Visit Public Plans Site" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <span className="brand-mark" style={{ width: 40, height: 40, borderRadius: 10 }}>
                <img src="/logoAppointify.png" alt="Appointify logo" />
              </span>
              <span style={{ display: "flex", flexDirection: "column" }}>
                <strong>Appointify</strong>
                <span>Super Admin Console · Local Multi-DB Store</span>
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
              href="/app"
              className="btn-quick-leave"
              style={{ textDecoration: "none" }}
            >
              <span>Open Clinic Portal →</span>
            </Link>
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
        </div>
      </nav>

      {/* Main Content */}
      <main className="admin-main-container">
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
        ) : (
          <PlansManagerTab plans={plans} onSavePlans={handleSavePlans} />
        )}
      </main>
    </div>
  );
}
