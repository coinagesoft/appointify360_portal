export type PlanName = string;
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

export const PLAN_ENTITLEMENTS: Record<string, PlanFeatures> = {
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
    pharmacy: false,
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
  { id: "overview", label: "Overview & Analytics", href: "/admin", icon: "grid", roles: ["Doctor"] },
  { id: "appointments", label: "Appointments & Queue", href: "/admin/appointments", icon: "calendar", roles: ["Doctor", "Receptionist"], feature: "appointments_queue" },
  { id: "booking-form", label: "Online Booking Form", href: "/admin/booking-form", icon: "calendar", roles: ["Doctor"], feature: "booking_form_builder" },
  { id: "patients", label: "Patients Directory", href: "/admin/patients", icon: "users", roles: ["Doctor", "Receptionist"], feature: "patients_directory" },
  { id: "payments", label: "Payments & Billing", href: "/admin/payments", icon: "card", roles: ["Doctor", "Receptionist"], feature: "payments_billing" },
  { id: "availability", label: "Doctor Availability", href: "/admin/availability", icon: "clock", roles: ["Doctor"], feature: "availability_leave" },
  { id: "medicines", label: "Medicines & Inventory", href: "/admin/medicines", icon: "pill", roles: ["Doctor", "Pharmacist"], feature: "pharmacy_inventory" },
  { id: "pathology", label: "Pathology & Biopsy", href: "/admin/pathology", icon: "lab", roles: ["Doctor", "Receptionist"], feature: "pathology_workflow" },
  { id: "staff", label: "Staff Management", href: "/admin/staff", icon: "users", roles: ["Doctor"], feature: "staff_management" },
  { id: "expenses", label: "Expenses", href: "/admin/expenses", icon: "card", roles: ["Doctor"], feature: "expense_management" },
] as const;

export const MODULE_FEATURES = Object.fromEntries(
  moduleRegistry.filter((item) => "feature" in item).map((item) => [item.id, item.feature])
) as Record<string, string>;

export function getModulesFor(_plan: PlanName, role: RoleName) {
  return moduleRegistry.filter((item) => {
    if (!(item.roles as readonly RoleName[]).includes(role)) return false;
    return true;
  });
}

export function hasPlanFeature(plan: PlanName, feature: keyof PlanFeatures): boolean {
  return PLAN_ENTITLEMENTS[plan]?.[feature] === true;
}
