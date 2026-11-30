export type PlanName = "Solo" | "Multi" | "Full";
export type RoleName = "Doctor" | "Receptionist" | "Pharmacist";

export interface PlanFeatures {
  multiDoctor: boolean;
  maxDoctors: number;
  doctorPicker: boolean;
  perDoctorSchedule: boolean;
  onlineConsultation: boolean;
  revenueAnalytics: boolean;
  emrVitals: boolean;
  emrHistory: boolean;
  emrVisitNotes: boolean;
  pathology: boolean;
  pharmacy: boolean;
  whatsappReminders: boolean;
  voiceReminders: boolean;
  emailReminders: boolean;
}

export const PLAN_ENTITLEMENTS: Record<PlanName, PlanFeatures> = {
  Solo: {
    multiDoctor: false,
    maxDoctors: 1,
    doctorPicker: false,
    perDoctorSchedule: false,
    onlineConsultation: false,
    revenueAnalytics: false,
    emrVitals: false,
    emrHistory: false,
    emrVisitNotes: false,
    pathology: false,
    pharmacy: false, // basic catalog only
    whatsappReminders: false,
    voiceReminders: false,
    emailReminders: true,
  },
  Multi: {
    multiDoctor: true,
    maxDoctors: 5,
    doctorPicker: true,
    perDoctorSchedule: true,
    onlineConsultation: false,
    revenueAnalytics: true,
    emrVitals: false,
    emrHistory: false,
    emrVisitNotes: false,
    pathology: false,
    pharmacy: true,
    whatsappReminders: true,
    voiceReminders: true,
    emailReminders: true,
  },
  Full: {
    multiDoctor: true,
    maxDoctors: 15,
    doctorPicker: true,
    perDoctorSchedule: true,
    onlineConsultation: true,
    revenueAnalytics: true,
    emrVitals: true,
    emrHistory: true,
    emrVisitNotes: true,
    pathology: true,
    pharmacy: true,
    whatsappReminders: true,
    voiceReminders: true,
    emailReminders: true,
  },
};

export const moduleRegistry = [
  { id: "overview", label: "Overview & Analytics", href: "/app", icon: "grid", roles: ["Doctor"] },
  { id: "appointments", label: "Appointments & Queue", href: "/app/appointments", icon: "calendar", roles: ["Doctor", "Receptionist"] },
  { id: "patients", label: "Patients Directory", href: "/app/patients", icon: "users", roles: ["Doctor", "Receptionist"] },
  { id: "payments", label: "Payments & Billing", href: "/app/payments", icon: "card", roles: ["Doctor", "Receptionist"] },
  { id: "availability", label: "Doctor Availability", href: "/app/availability", icon: "clock", roles: ["Doctor"] },
  { id: "medicines", label: "Medicines & Inventory", href: "/app/medicines", icon: "pill", roles: ["Doctor", "Pharmacist"] },
  { id: "pathology", label: "Pathology & Biopsy", href: "/app/pathology", icon: "lab", roles: ["Doctor", "Receptionist"], requiresPlan: "Full" as PlanName },
] as const;

export function getModulesFor(plan: PlanName, role: RoleName) {
  return moduleRegistry.filter((item) => {
    // Check role access
    if (!(item.roles as readonly RoleName[]).includes(role)) return false;
    return true;
  });
}

export function hasPlanFeature(plan: PlanName, feature: keyof PlanFeatures): boolean {
  return PLAN_ENTITLEMENTS[plan][feature] === true;
}
