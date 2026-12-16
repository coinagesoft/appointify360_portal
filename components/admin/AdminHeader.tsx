"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEntitlements } from "@/lib/entitlements-context";
import { getModulesFor } from "@/lib/entitlements";
import {
  IconOverview,
  IconCalendar,
  IconUsers,
  IconPayments,
  IconAvailability,
  IconMedicineBottle,
  IconMicroscope,
  IconLogOut,
  IconPlus,
} from "./AdminIcons";

interface AdminHeaderProps {
  onQuickWalkIn?: () => void;
  clinicNameOverride?: string;
  userNameOverride?: string;
  userRoleOverride?: string;
}

export default function AdminHeader({
  onQuickWalkIn,
  clinicNameOverride,
  userNameOverride,
  userRoleOverride,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    plan,
    role,
    clinicName,
    doctorName,
    activeClient,
    canAccess,
    hasFeature,
  } = useEntitlements();

  const [loggingOut, setLoggingOut] = useState(false);

  const modules = getModulesFor(plan, role).filter((item) =>
    (!("feature" in item) || hasFeature(item.feature)) &&
    (role !== "Pharmacist" || hasFeature("pharmacist_role"))
  );
  const displayName = userNameOverride || doctorName;
  const brandName = activeClient?.portalConfig?.brandName?.trim() || clinicName;
  const brandLogo = activeClient?.portalConfig?.logoUrl;
  const rawRole = (userRoleOverride || role).toLowerCase();

  function getRoleBadge() {
    if (rawRole === "receptionist") {
      return { icon: "📋", label: "Receptionist" };
    }
    if (rawRole === "pharmacist") {
      return { icon: "💊", label: "Pharmacist" };
    }
    if (rawRole === "admin") {
      return { icon: "🩺", label: "Doctor / Clinic Admin" };
    }
    return { icon: "🩺", label: "Doctor / Super Admin" };
  }

  const roleBadge = getRoleBadge();

  function getModuleIcon(icon: string) {
    switch (icon) {
      case "grid":
        return <IconOverview size={18} />;
      case "calendar":
        return <IconCalendar size={18} />;
      case "users":
        return <IconUsers size={18} />;
      case "card":
        return <IconPayments size={18} />;
      case "clock":
        return <IconAvailability size={18} />;
      case "pill":
        return <IconMedicineBottle size={18} />;
      case "lab":
        return <IconMicroscope size={18} />;
      default:
        return <span>•</span>;
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network error and still redirect
    } finally {
      router.replace("/login");
    }
  }

  return (
    <>
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-topbar-left" style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <Link href={role === "Pharmacist" ? "/admin/medicines" : "/admin"} className="admin-brand-link" title="Clinic Management Portal">
              {brandLogo && <img src={brandLogo} alt="" style={{ width: 28, height: 28, objectFit: "contain", borderRadius: 6 }} />}
              <strong suppressHydrationWarning style={activeClient?.portalConfig?.primaryColor ? { color: activeClient.portalConfig.primaryColor } : undefined}>{activeClient?.portalConfig?.brandName?.trim() || clinicNameOverride || clinicName}</strong>
              <span suppressHydrationWarning>Management Portal</span>
            </Link>

            {/* Static Role Badge (read-only; switching roles requires logging out and signing in with that account) */}
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "20px",
                  background: "#EBF5FF",
                  border: "1px solid #BAE0FD",
                  color: "#005EC4",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
                title="Role is tied to your login session. Logout and sign in with another account to switch roles."
              >
                <span>{roleBadge.icon}</span>
                <span>{roleBadge.label}</span>
              </span>
              {displayName && (
                <span
                  suppressHydrationWarning
                  style={{ fontSize: "12.5px", color: "#D7E7FA", fontWeight: 600 }}
                >
                  ({displayName})
                </span>
              )}
            </div>
          </div>

          <div className="admin-topbar-right" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {hasFeature("whatsapp_reminders") && <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "6px 14px",
                borderRadius: "10px",
                background: canAccess("whatsappReminders") ? "rgba(16, 185, 129, 0.16)" : "rgba(225, 29, 72, 0.16)",
                border: `1px solid ${canAccess("whatsappReminders") ? "rgba(16, 185, 129, 0.35)" : "rgba(225, 29, 72, 0.35)"}`,
                color: canAccess("whatsappReminders") ? "#A7F3D0" : "#FDA4AF",
                fontSize: "12px",
                fontWeight: 700,
              }}
              title={canAccess("whatsappReminders") ? "WhatsApp & Voice Reminders Active" : "WhatsApp not linked"}
            >
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  background: canAccess("whatsappReminders") ? "#34D399" : "#FB7185",
                }}
              />
              <span>{canAccess("whatsappReminders") ? "WhatsApp linked" : "WhatsApp not linked"}</span>
            </div>}

            {onQuickWalkIn && hasFeature("appointments_queue") && (
              <button
                type="button"
                className="btn-quick-leave"
                onClick={onQuickWalkIn}
              >
                <IconPlus size={15} />
                <span>Walk-in</span>
              </button>
            )}

            <button
              type="button"
              className="btn-logout"
              disabled={loggingOut}
              onClick={handleLogout}
              title="Sign out and switch account"
            >
              <IconLogOut size={15} />
              <span>{loggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Tabs navigation */}
      <nav className="admin-nav-tabs" aria-label="Dashboard navigation">
        <div className="container nav-tabs-container" style={{ display: "flex", gap: "2px" }}>
          {modules.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-tab-btn ${isActive ? "active" : ""}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "9px",
                  position: "relative",
                }}
              >
                <span className="nav-icon" style={{ display: "grid", placeItems: "center" }}>
                  {getModuleIcon(item.icon)}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
          {rawRole === "admin" && hasFeature("multi_doctor") && (
            <Link
              href="/admin/users"
              className={"admin-tab-btn" + (pathname === "/admin/users" ? " active" : "")}
              style={{ display: "inline-flex", alignItems: "center", gap: 9 }}
            >
              <span className="nav-icon"><IconUsers size={18} /></span>
              <span>Staff</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
