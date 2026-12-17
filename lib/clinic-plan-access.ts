import "server-only";

import type { Pool, RowDataPacket } from "mysql2/promise";
import { clientIdFromManagedClinicSessionId, readSuperAdminState } from "@/lib/super-admin-db";
import { getClientFeatureKeys, type ClientTenant, type ExistingFeatureKey } from "@/lib/super-admin-store";

export function isClientSubscriptionAccessible(client: ClientTenant, now = new Date()): boolean {
  if (client.status !== "Active" && client.status !== "Trial") return false;
  const subscription = client.subscription;
  if (!subscription) return true;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(now);
  const plusGrace = (date?: string) => {
    if (!date) return false;
    const deadline = new Date(date + "T00:00:00Z");
    if (Number.isNaN(deadline.getTime())) return false;
    deadline.setUTCDate(deadline.getUTCDate() + Math.max(0, subscription.gracePeriodDays || 0));
    return deadline.toISOString().slice(0, 10) >= today;
  };
  if (subscription.state === "cancelled") return Boolean(subscription.periodEndsAt && subscription.periodEndsAt >= today);
  if (subscription.state === "trial") return plusGrace(subscription.trialEndsAt);
  if (subscription.periodEndsAt && subscription.periodEndsAt < today) return plusGrace(subscription.periodEndsAt);
  if (subscription.state === "past_due" || subscription.paymentStatus === "overdue") return plusGrace(subscription.periodEndsAt);
  return true;
}

export async function clientFeatureEnabled(clientId: string, feature: ExistingFeatureKey): Promise<boolean> {
  const state = await readSuperAdminState();
  const client = state.clients.find((item) => item.id.toLowerCase() === clientId.toLowerCase());
  if (!client) return false;
  const plan = state.plans.find((item) => item.id === client.planId);
  return getClientFeatureKeys(client, plan).includes(feature);
}

export async function assertClinicPlanUserLimit(pool: Pool, clientId: string, role: string): Promise<void> {
  const state = await readSuperAdminState();
  const client = state.clients.find((item) => item.id.toLowerCase() === clientId.toLowerCase());
  if (!client) return;
  const plan = state.plans.find((item) => item.id === client.planId);
  if (!plan) return;
  const limitText = role === "doctor" ? plan.limits.doctors
    : role === "receptionist" ? plan.limits.receptionists
      : role === "pharmacist" ? plan.limits.pharmacists : "";
  const match = limitText.match(/\d+/);
  const maximum = match ? Number(match[0]) : Number.POSITIVE_INFINITY;
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM admin_users WHERE active = 1 AND role = ?",
    [role]
  );
  if (Number(rows[0]?.total || 0) >= maximum) {
    throw new Error("This clinic's plan allows up to " + maximum + " " + role + (maximum === 1 ? "" : "s") + ". Contact Super Admin to add another user.");
  }
  const featureForRole = role === "doctor" ? "multi_doctor" : role === "pharmacist" ? "pharmacist_role" : null;
  if (featureForRole && !getClientFeatureKeys(client, plan).includes(featureForRole as ExistingFeatureKey)) {
    if (role === "doctor" && Number(rows[0]?.total || 0) === 0) return;
    throw new Error("This clinic's plan does not include the " + role + " role. Contact Super Admin to enable it.");
  }
}

export async function featureAllowedForClinicSession(clinicSessionId: string, feature: ExistingFeatureKey): Promise<boolean> {
  const managedClientId = clientIdFromManagedClinicSessionId(clinicSessionId);
  if (managedClientId) return clientFeatureEnabled(managedClientId, feature);
  if (feature !== "booking_form_builder") return true;
  const state = await readSuperAdminState();
  const client = state.clients.find((item) =>
    item.id.toLowerCase() === clinicSessionId.toLowerCase() ||
    item.subdomain?.toLowerCase() === clinicSessionId.toLowerCase()
  );
  if (!client) return false;
  const plan = state.plans.find((item) => item.id === client.planId);
  return getClientFeatureKeys(client, plan).includes(feature);
}
