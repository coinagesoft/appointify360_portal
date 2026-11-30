"use client";

import { createContext, useContext, useEffect, useState, useMemo } from "react";
import { PlanName, RoleName, PlanFeatures, PLAN_ENTITLEMENTS } from "./entitlements";

type EntitlementsValue = {
  plan: PlanName;
  role: RoleName;
  features: PlanFeatures;
  clinicName: string;
  doctorName: string;
  setPlan: (plan: PlanName) => void;
  setRole: (role: RoleName) => void;
  canAccess: (feature: keyof PlanFeatures) => boolean;
};

export const EntitlementsContext = createContext<EntitlementsValue | null>(null);

export function EntitlementsProvider({ children }: { children: React.ReactNode }) {
  const [plan, setPlanState] = useState<PlanName>("Solo");
  const [role, setRoleState] = useState<RoleName>("Doctor");
  const [clinicName, setClinicName] = useState("Dr. Kolhe Heart & Health Clinic");
  const [doctorName, setDoctorName] = useState("Dr. Tejas Kolhe");

  useEffect(() => {
    try {
      const savedPlan = localStorage.getItem("appointify_plan") as PlanName;
      const savedRole = localStorage.getItem("appointify_role") as RoleName;
      const savedReg = localStorage.getItem("appointify_registration");

      if (savedPlan === "Solo" || savedPlan === "Multi" || savedPlan === "Full") {
        setPlanState(savedPlan);
      }
      if (savedRole === "Doctor" || savedRole === "Receptionist" || savedRole === "Pharmacist") {
        setRoleState(savedRole);
      }
      if (savedReg) {
        const reg = JSON.parse(savedReg);
        if (reg.clinic) setClinicName(reg.clinic);
        if (reg.doctor) setDoctorName(reg.doctor);
      }
    } catch {
      // fallback to defaults
    }
  }, []);

  function setPlan(next: PlanName) {
    setPlanState(next);
    localStorage.setItem("appointify_plan", next);
  }

  function setRole(next: RoleName) {
    setRoleState(next);
    localStorage.setItem("appointify_role", next);
  }

  const features = useMemo(() => PLAN_ENTITLEMENTS[plan], [plan]);

  const canAccess = (feature: keyof PlanFeatures) => features[feature] === true;

  return (
    <EntitlementsContext.Provider
      value={{
        plan,
        role,
        features,
        clinicName,
        doctorName,
        setPlan,
        setRole,
        canAccess,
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
