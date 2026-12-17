"use client";

import React, { useEffect, useState } from "react";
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
  IconCross,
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
    hasFeature,
  } = useEntitlements();

  const [loggingOut, setLoggingOut] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [whatsappStatus, setWhatsappStatus] = useState<{
    status: string;
    connected: boolean;
    phoneNumber: string | null;
    qrDataUrl: string | null;
    error: string | null;
  } | null>(null);
  const [whatsappActionError, setWhatsappActionError] = useState("");
  const [whatsappDisconnecting, setWhatsappDisconnecting] = useState(false);
  const rawRole = (userRoleOverride || role).toLowerCase();

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || rawRole !== "admin" || !hasFeature("whatsapp_reminders")) return;
    let active = true;
    const refreshStatus = () => fetch("/api/admin/whatsapp", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (active && response.ok) setWhatsappStatus(result);
      })
      .catch(() => undefined);
    void refreshStatus();
    const timer = window.setInterval(() => void refreshStatus(), 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [hydrated, rawRole, hasFeature]);

  useEffect(() => {
    if (!whatsappOpen) return;
    let active = true;
    const loadStatus = async () => {
      try {
        const response = await fetch("/api/admin/whatsapp", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result?.error || "Could not load WhatsApp connection.");
        if (active) {
          setWhatsappStatus(result);
          setWhatsappActionError("");
        }
      } catch (error) {
        if (active) setWhatsappActionError(error instanceof Error ? error.message : "Could not load WhatsApp connection.");
      }
    };
    void loadStatus();
    const timer = window.setInterval(() => void loadStatus(), 1800);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [whatsappOpen]);

  async function disconnectWhatsApp() {
    setWhatsappDisconnecting(true);
    setWhatsappActionError("");
    try {
      const response = await fetch("/api/admin/whatsapp", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Could not disconnect WhatsApp.");
      setWhatsappStatus({ status: "disconnected", connected: false, phoneNumber: null, qrDataUrl: null, error: null });
      setWhatsappOpen(false);
    } catch (error) {
      setWhatsappActionError(error instanceof Error ? error.message : "Could not disconnect WhatsApp.");
    } finally {
      setWhatsappDisconnecting(false);
    }
  }

  const modules = hydrated ? getModulesFor(plan, role).filter((item) =>
    (!("feature" in item) || hasFeature(item.feature)) &&
    ((item.id !== "staff" && item.id !== "expenses") || rawRole === "admin") &&
    (role !== "Pharmacist" || hasFeature("pharmacist_role"))
  ) : [];
  const displayName = userNameOverride || doctorName;
  const brandName = activeClient?.portalConfig?.brandName?.trim() || clinicName;
  const brandLogo = activeClient?.portalConfig?.logoUrl;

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
              {hydrated && brandLogo && <img src={brandLogo} alt="" style={{ width: 28, height: 28, objectFit: "contain", borderRadius: 6 }} />}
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
                <span suppressHydrationWarning>{roleBadge.icon}</span>
                <span suppressHydrationWarning>{roleBadge.label}</span>
              </span>
              {hydrated && displayName && (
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
            {hydrated && hasFeature("whatsapp_reminders") && rawRole === "admin" && (
              <button
                type="button"
                className={`admin-whatsapp-connect${whatsappStatus?.connected ? " is-connected" : ""}`}
                onClick={() => setWhatsappOpen(true)}
                title="Connect this clinic's WhatsApp number"
              >
                <span className="admin-whatsapp-status-dot" />
                <span>{whatsappStatus?.connected ? "WhatsApp connected" : "Connect WhatsApp"}</span>
              </button>
            )}

            {hydrated && onQuickWalkIn && hasFeature("appointments_queue") && (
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

      {whatsappOpen && (
        <div className="admin-whatsapp-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setWhatsappOpen(false); }}>
          <section className="admin-whatsapp-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-whatsapp-title">
            <header className="admin-whatsapp-dialog-header">
              <div>
                <span>CLINIC WHATSAPP</span>
                <h2 id="admin-whatsapp-title">{clinicName || "Clinic"} connection</h2>
                <p>Link this clinic’s WhatsApp account to send appointment confirmations and prescriptions.</p>
              </div>
              <button type="button" className="btn-drawer-close" onClick={() => setWhatsappOpen(false)} aria-label="Close WhatsApp connection"><IconCross size={17} /></button>
            </header>
            <div className="admin-whatsapp-dialog-body">
              {whatsappStatus?.connected ? (
                <div className="admin-whatsapp-connected-card">
                  <span className="admin-whatsapp-connected-check">✓</span>
                  <strong>WhatsApp is connected</strong>
                  <span>{whatsappStatus.phoneNumber || "Clinic number linked"}</span>
                  <p>Messages sent by this clinic will use this linked account.</p>
                  <button type="button" className="admin-whatsapp-disconnect" onClick={() => void disconnectWhatsApp()} disabled={whatsappDisconnecting}>
                    {whatsappDisconnecting ? "Disconnecting…" : "Disconnect number"}
                  </button>
                </div>
              ) : whatsappStatus?.qrDataUrl ? (
                <div className="admin-whatsapp-qr-card">
                  <img src={whatsappStatus.qrDataUrl} alt="WhatsApp linked-device QR code" />
                  <strong>Scan with WhatsApp</strong>
                  <ol>
                    <li>Open WhatsApp Business on the clinic phone.</li>
                    <li>Go to <b>Linked devices</b> and tap <b>Link a device</b>.</li>
                    <li>Scan this QR code before it expires.</li>
                  </ol>
                  <span>The QR refreshes automatically if it expires.</span>
                </div>
              ) : (
                <div className="admin-whatsapp-waiting">
                  <span className="admin-whatsapp-loader" />
                  <strong>{whatsappStatus?.status === "reconnecting" ? "Reconnecting to WhatsApp…" : "Preparing secure QR code…"}</strong>
                  <span>Keep this window open while the clinic connection starts.</span>
                </div>
              )}
              {(whatsappActionError || whatsappStatus?.error) && <p className="admin-whatsapp-error" role="alert">{whatsappActionError || whatsappStatus?.error}</p>}
            </div>
          </section>
        </div>
      )}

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
          {hydrated && rawRole === "admin" && hasFeature("multi_doctor") && (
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
