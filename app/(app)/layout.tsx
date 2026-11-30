"use client";

import React, { Suspense } from "react";
import { EntitlementsProvider } from "@/lib/entitlements-context";
import AdminHeader from "@/components/admin/AdminHeader";

function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-portal-wrapper">
      <AdminHeader />
      <main className="admin-main-container">{children}</main>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <EntitlementsProvider>
      <Suspense fallback={<div className="dash-layout"><main className="dash-main gallery-skeleton" style={{ minHeight: "50vh" }} /></div>}>
        <DashboardShell>{children}</DashboardShell>
      </Suspense>
    </EntitlementsProvider>
  );
}
