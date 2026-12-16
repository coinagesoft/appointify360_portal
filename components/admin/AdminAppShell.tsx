"use client";

import React, { Suspense } from "react";
import { EntitlementsProvider, useEntitlements } from "@/lib/entitlements-context";
import AdminHeader from "@/components/admin/AdminHeader";

export default function AdminAppShell({
  children,
  clinicName,
  userName,
  userRole,
}: {
  children: React.ReactNode;
  clinicName: string;
  userName: string;
  userRole?: string;
}) {
  return (
    <EntitlementsProvider
      clinicName={clinicName}
      doctorName={userName}
      userRole={userRole}
    >
      <TenantPortalFrame>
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
            userRoleOverride={userRole}
          />
          <main className="admin-main-container">{children}</main>
        </div>
      </Suspense>
      </TenantPortalFrame>
    </EntitlementsProvider>
  );
}

function TenantPortalFrame({ children }: { children: React.ReactNode }) {
  const { activeClient } = useEntitlements();
  const color = activeClient?.portalConfig?.primaryColor;
  return <div style={color ? { "--primary": color, "--primary-dark": color } as React.CSSProperties : undefined}>{children}</div>;
}
