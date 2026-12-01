"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEntitlements } from "@/lib/entitlements-context";
import { PlanName, RoleName, getModulesFor } from "@/lib/entitlements";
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
}

export default function AdminHeader({
  onQuickWalkIn,
  clinicNameOverride,
  userNameOverride,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { plan, role, clinicName, doctorName, setPlan, setRole, canAccess } = useEntitlements();
  const [showPlanMenu, setShowPlanMenu] = useState(false);
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const modules = getModulesFor(plan, role);

  async function logout() {
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out failed.");
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError("Unable to sign out. Please try again.");
    }
  }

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

  return (
    <>
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-topbar-left" style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            <Link href="/" className="admin-brand-link" title="Visit Public Site">
              <strong suppressHydrationWarning>{clinicNameOverride || clinicName}</strong>
              <span suppressHydrationWarning>
                Management Portal · {userNameOverride || doctorName}
              </span>
            </Link>

            {/* Live Interactive Plan Switcher */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="admin-role-pill"
                style={{
                  background: plan === "Full" ? "#10B981" : plan === "Multi" ? "var(--secondary)" : "rgba(255,255,255,0.18)",
                  color: "#ffffff",
                  border: "none",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  fontWeight: 700,
                  fontSize: "12px",
                  borderRadius: "20px",
                }}
                onClick={() => setShowPlanMenu(!showPlanMenu)}
                title="Click to switch plan"
              >
                <span>◇</span>
                <span>{plan} Plan</span>
                <span style={{ fontSize: "10px", opacity: 0.8 }}>▼</span>
              </button>

              {showPlanMenu && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    marginTop: "8px",
                    background: "#ffffff",
                    borderRadius: "12px",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
                    padding: "8px",
                    zIndex: 100,
                    minWidth: "220px",
                    border: "1px solid #E2E5F8",
                  }}
                >
                  <div style={{ padding: "6px 10px", fontSize: "11px", fontWeight: 800, color: "#65698A", textTransform: "uppercase" }}>
                    Switch Active Plan
                  </div>
                  {(["Solo", "Multi", "Full"] as PlanName[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "8px 12px",
                        border: "none",
                        borderRadius: "8px",
                        background: plan === p ? "#EEF2FF" : "transparent",
                        color: plan === p ? "#4338CA" : "#1F2278",
                        fontWeight: plan === p ? 700 : 500,
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                      onClick={() => {
                        setPlan(p);
                        setShowPlanMenu(false);
                      }}
                    >
                      <span>{p} Plan</span>
                      <span style={{ fontSize: "11px", color: "#65698A" }}>
                        {p === "Solo" ? "1 Doctor" : p === "Multi" ? "5 Doctors" : "Full EMR & Lab"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Role Switcher */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "20px",
                  background: "rgba(255,255,255,0.12)",
                  border: "1px solid rgba(255,255,255,0.25)",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
                onClick={() => setShowRoleMenu(!showRoleMenu)}
                title="Click to test as Doctor, Receptionist, or Pharmacist"
              >
                <span>{role === "Doctor" ? "🩺" : role === "Receptionist" ? "📋" : "💊"}</span>
                <span>{role} Role</span>
                <span style={{ fontSize: "10px", opacity: 0.8 }}>▼</span>
              </button>

              {showRoleMenu && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    marginTop: "8px",
                    background: "#ffffff",
                    borderRadius: "12px",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
                    padding: "8px",
                    zIndex: 100,
                    minWidth: "200px",
                    border: "1px solid #E2E5F8",
                  }}
                >
                  <div style={{ padding: "6px 10px", fontSize: "11px", fontWeight: 800, color: "#65698A", textTransform: "uppercase" }}>
                    Switch Role Access
                  </div>
                  {(["Doctor", "Receptionist", "Pharmacist"] as RoleName[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "8px 12px",
                        border: "none",
                        borderRadius: "8px",
                        background: role === r ? "#EEF2FF" : "transparent",
                        color: role === r ? "#4338CA" : "#1F2278",
                        fontWeight: role === r ? 700 : 500,
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                      onClick={() => {
                        setRole(r);
                        setShowRoleMenu(false);
                      }}
                    >
                      <span>{r === "Doctor" ? "🩺" : r === "Receptionist" ? "📋" : "💊"}</span>
                      <span>{r}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="admin-topbar-right" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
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
              title={canAccess("whatsappReminders") ? "WhatsApp & Voice Reminders Active" : "Upgrade to Multi Plan to link WhatsApp"}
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
            </div>

            {onQuickWalkIn && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{
                  background: "var(--secondary)",
                  color: "#ffffff",
                  boxShadow: "0 6px 18px rgba(241,119,50,0.3)",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "13px",
                }}
                onClick={onQuickWalkIn}
              >
                <IconPlus size={15} />
                <span>Walk-in</span>
              </button>
            )}

            {logoutError && <span role="alert">{logoutError}</span>}
            <button
              type="button"
              className="btn-logout"
              onClick={logout}
              title="Sign out of portal"
            >
              <IconLogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Tabs navigation */}
      <nav className="admin-nav-tabs" aria-label="Dashboard navigation">
        <div className="container nav-tabs-container" style={{ display: "flex", gap: "2px" }}>
          {modules.map((item) => {
            const isActive = pathname === item.href;
            const isPathologyRestricted = item.id === "pathology" && plan !== "Full";
            const countBadge =
              item.id === "appointments"
                ? { count: 8, orange: false }
                : item.id === "patients"
                ? { count: 6, orange: false }
                : item.id === "availability"
                ? { count: 3, orange: true }
                : null;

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
                {countBadge && (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "1px 7px",
                      borderRadius: "999px",
                      background: countBadge.orange ? "#FFF2EA" : "#EEF0FF",
                      color: countBadge.orange ? "var(--cta)" : "var(--primary)",
                    }}
                  >
                    {countBadge.count}
                  </span>
                )}
                {isPathologyRestricted && (
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "2px 6px",
                      borderRadius: "10px",
                      background: "#EEF0FF",
                      color: "var(--primary)",
                      fontWeight: 800,
                      letterSpacing: "0.4px",
                    }}
                  >
                    FULL
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
