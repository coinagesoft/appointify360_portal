"use client";

import React, { Suspense } from "react";
import { EntitlementsProvider } from "@/lib/entitlements-context";
import AdminHeader from "@/components/admin/AdminHeader";

export default function AdminAppShell({
  children,
  clinicName,
  userName,
}: {
  children: React.ReactNode;
  clinicName: string;
  userName: string;
}) {
  return (
    <EntitlementsProvider clinicName={clinicName} doctorName={userName}>
      <Suspense
        fallback={
          <div className="dash-layout">
            <main
              className="dash-main gallery-skeleton"
              style={{ minHeight: "50vh" }}
            />
          </div>
        }
      >
        <div className="admin-portal-wrapper">
          <AdminHeader
            clinicNameOverride={clinicName}
            userNameOverride={userName}
          />
          <main className="admin-main-container">{children}</main>
        </div>
      </Suspense>
    </EntitlementsProvider>
  );
}
