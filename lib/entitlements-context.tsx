"use client";

import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import type { PlanName, RoleName, PlanFeatures } from "./entitlements";
import {
  DynamicPlan,
  ClientTenant,
  DEFAULT_DYNAMIC_PLANS,
  loadSuperAdminState,
  mapFeaturesToPlanFlags,
  getClientFeatureKeys,
  setActiveTenantClient,
} from "./super-admin-store";
import type { ExistingFeatureKey } from "./super-admin-store";

type EntitlementsValue = {
  plan: PlanName;
  planId: string;
  availablePlans: DynamicPlan[];
  clients: ClientTenant[];
  activeClient: ClientTenant | null;
  role: RoleName;
  features: PlanFeatures;
  clinicName: string;
  doctorName: string;
  setPlan: (planNameOrId: string) => void;
  setActiveClient: (clientId: string) => void;
  setRole: (role: RoleName) => void;
  canAccess: (feature: keyof PlanFeatures) => boolean;
  hasFeature: (feature: ExistingFeatureKey) => boolean;
  isReady: boolean;
};

export const EntitlementsContext = createContext<EntitlementsValue | null>(null);

function normalizeRole(raw?: string): RoleName {
  const r = (raw || "").toLowerCase();
  if (r === "receptionist") return "Receptionist";
  if (r === "pharmacist") return "Pharmacist";
  return "Doctor";
}

export function EntitlementsProvider({
  children,
  clinicName: initialClinicName,
  doctorName: initialDoctorName,
  userRole: initialUserRole,
}: {
  children: React.ReactNode;
  clinicName?: string;
  doctorName?: string;
  userRole?: string;
}) {
  const [availablePlans, setAvailablePlans] = useState<DynamicPlan[]>(DEFAULT_DYNAMIC_PLANS);
  const [clients, setClients] = useState<ClientTenant[]>([]);
  const [activeClient, setActiveClientState] = useState<ClientTenant | null>(null);
  const [planId, setPlanId] = useState<string>("plan-solo");
  const [role, setRoleState] = useState<RoleName>(normalizeRole(initialUserRole));
  const [clinicName, setClinicName] = useState(initialClinicName || "Kolhe Heart & Health Clinic");
  const [doctorName, setDoctorName] = useState(initialDoctorName || "Dr. Tejas Kolhe");
  const [isReady, setIsReady] = useState(false);

  const syncFromStore = useCallback(async () => {
    const state = loadSuperAdminState();
    setAvailablePlans(state.plans);
    setClients(state.clients);

    const savedPlanId = localStorage.getItem("appointify_plan_id");
    const savedPlanName = localStorage.getItem("appointify_plan");
    const savedRole = localStorage.getItem("appointify_role") as RoleName;
    const savedReg = localStorage.getItem("appointify_registration");

    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const sessionMatchedClient = initialClinicName
      ? state.clients.find(
          (c) =>
            normalize(c.clinicName).includes(normalize(initialClinicName).slice(0, 8)) ||
            normalize(initialClinicName).includes(normalize(c.clinicName).slice(0, 8))
        ) || null
      : null;

    let activeClientFromBrowser: ClientTenant | null = null;
    try {
      const rawActiveClient = localStorage.getItem("appointify_active_client_json");
      if (rawActiveClient) activeClientFromBrowser = JSON.parse(rawActiveClient) as ClientTenant;
    } catch {
      activeClientFromBrowser = null;
    }
    const client = sessionMatchedClient || state.clients.find((c) => c.id === state.activeClientId) || activeClientFromBrowser;
    setActiveClientState(client);

    // A matched client must always use its assigned plan; saved browser choices are a fallback only.
    let matchedPlan =
      (client ? state.plans.find((p) => p.id === client.planId) : undefined) ||
      state.plans.find((p) => p.id === savedPlanId) ||
      state.plans.find((p) => p.name.toLowerCase() === (savedPlanName || "").toLowerCase()) ||
      state.plans[0];

    if (matchedPlan) {
      setPlanId(matchedPlan.id);
    }

    if (initialUserRole) {
      setRoleState(normalizeRole(initialUserRole));
    } else if (savedRole === "Doctor" || savedRole === "Receptionist" || savedRole === "Pharmacist") {
      setRoleState(savedRole);
    }

    if (initialClinicName) {
      setClinicName(initialClinicName);
    } else if (savedReg) {
      try {
        const reg = JSON.parse(savedReg);
        if (reg.clinic) setClinicName(reg.clinic);
        if (reg.doctor) setDoctorName(reg.doctor);
      } catch {
        // ignore parse errors
      }
    } else if (client) {
      setClinicName(client.clinicName);
      setDoctorName(client.doctorName);
    }
    try {
      const response = await fetch("/api/clinic/entitlements", { cache: "no-store" });
      if (response.ok) {
        const central = await response.json();
        if (Array.isArray(central.plans)) setAvailablePlans(central.plans);
        if (central.client) {
          setClients([central.client]);
          setActiveClientState(central.client);
          setClinicName(central.client.clinicName);
          setDoctorName(central.client.doctorName);
        }
        if (central.plan?.id) {
          setPlanId(central.plan.id);
          localStorage.setItem("appointify_plan_id", central.plan.id);
          localStorage.setItem("appointify_plan", central.plan.name);
        }
      }
    } catch {
      // Keep the locally cached entitlement while the platform service is unavailable.
    }
    setIsReady(true);
  }, [initialClinicName, initialUserRole]);

  useEffect(() => {
    syncFromStore();
    const handler = () => syncFromStore();
    window.addEventListener("appointify:superadmin-updated", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("appointify:superadmin-updated", handler);
      window.removeEventListener("storage", handler);
    };
  }, [syncFromStore]);

  const activePlanObj = useMemo(() => {
    return availablePlans.find((p) => p.id === planId) || availablePlans[0] || DEFAULT_DYNAMIC_PLANS[0];
  }, [availablePlans, planId]);

  const activeFeatureKeys = useMemo(
    () => activeClient ? getClientFeatureKeys(activeClient, activePlanObj) : activePlanObj.features,
    [activeClient, activePlanObj]
  );

  const plan = activePlanObj.name;

  function setPlan(planNameOrId: string) {
    const match =
      availablePlans.find((p) => p.id === planNameOrId) ||
      availablePlans.find((p) => p.name.toLowerCase() === planNameOrId.toLowerCase());
    if (match) {
      setPlanId(match.id);
      localStorage.setItem("appointify_plan_id", match.id);
      localStorage.setItem("appointify_plan", match.name);
    }
  }

  function setActiveClient(clientId: string) {
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setActiveTenantClient(found, availablePlans);
      syncFromStore();
    }
  }

  function setRole(next: RoleName) {
    setRoleState(next);
    localStorage.setItem("appointify_role", next);
  }

  const features = useMemo(
    () => mapFeaturesToPlanFlags(activeFeatureKeys, activePlanObj.limits.doctors),
    [activeFeatureKeys, activePlanObj.limits.doctors]
  );

  const canAccess = useCallback((feature: keyof PlanFeatures) => features[feature] === true, [features]);
  const hasFeature = useCallback(
    (feature: ExistingFeatureKey) => activeFeatureKeys.includes(feature),
    [activeFeatureKeys]
  );

  return (
    <EntitlementsContext.Provider
      value={{
        plan,
        planId,
        availablePlans,
        clients,
        activeClient,
        role,
        features,
        clinicName,
        doctorName,
        setPlan,
        setActiveClient,
        setRole,
        canAccess,
        hasFeature,
        isReady,
      }}
    >
      {children}
    </EntitlementsContext.Provider>
  );
}

export function useEntitlements() {
  const value = useContext(EntitlementsContext);
  if (!value) throw new Error("useEntitlements must be used inside EntitlementsProvider");
  return value;
}
