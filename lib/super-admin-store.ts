import { PlanFeatures } from "./entitlements";

export type ExistingFeatureKey =
  | "appointments_queue"
  | "patients_directory"
  | "payments_billing"
  | "availability_leave"
  | "prescriptions_rx"
  | "email_reminders"
  | "multi_doctor"
  | "per_doctor_schedule"
  | "revenue_analytics"
  | "pharmacy_inventory"
  | "pharmacist_role"
  | "whatsapp_reminders"
  | "voice_reminders"
  | "online_consultation"
  | "emr_vitals"
  | "emr_history"
  | "emr_visit_notes"
  | "pathology_workflow"
  | "staff_management"
  | "expense_management"
  | "booking_form_builder";

export interface ExistingFeatureDef {
  key: ExistingFeatureKey;
  label: string;
  shortLabel: string;
  category: "Core Practice" | "Multi-Doctor & Analytics" | "Pharmacy & Channels" | "EMR, Telehealth & Lab" | "Clinic Operations";
  description: string;
}

export const EXISTING_FEATURES: ExistingFeatureDef[] = [
  {
    key: "appointments_queue",
    label: "Appointments & Walk-in Queue",
    shortLabel: "Appointments & Queue",
    category: "Core Practice",
    description: "Table & interactive monthly calendar, walk-in booking, reschedule & status tracking",
  },
  {
    key: "patients_directory",
    label: "Patients Directory & Profiles",
    shortLabel: "Patients Directory",
    category: "Core Practice",
    description: "Patient registry, search, blood group filter & account balances",
  },
  {
    key: "payments_billing",
    label: "Payments, Invoicing & Receipts",
    shortLabel: "Payments & Billing",
    category: "Core Practice",
    description: "Transaction ledger, direct payment recording & printable clinic receipts",
  },
  {
    key: "availability_leave",
    label: "Doctor Availability & Leave Blocks",
    shortLabel: "Availability & Leave",
    category: "Core Practice",
    description: "Weekly consultation hours, slot duration, clinic location & leave blocks",
  },
  {
    key: "prescriptions_rx",
    label: "Electronic Prescriptions (Rx Letterhead)",
    shortLabel: "Prescriptions (Rx)",
    category: "Core Practice",
    description: "Digital Rx letterhead editor, dosage schedule presets & sharing",
  },
  {
    key: "email_reminders",
    label: "Automated Email Reminders",
    shortLabel: "Email Reminders",
    category: "Core Practice",
    description: "Automated appointment confirmation & follow-up email notifications",
  },
  {
    key: "multi_doctor",
    label: "Multi-Doctor Assignment & Picker",
    shortLabel: "Multi-Doctor Picker",
    category: "Multi-Doctor & Analytics",
    description: "Assign multiple specialists to appointments & filter queue by doctor",
  },
  {
    key: "per_doctor_schedule",
    label: "Per-Doctor Consultation Schedules",
    shortLabel: "Per-Doctor Schedules",
    category: "Multi-Doctor & Analytics",
    description: "Independent weekly hours, slot settings & leaves per doctor",
  },
  {
    key: "revenue_analytics",
    label: "Revenue Analytics & Financial Charts",
    shortLabel: "Revenue Analytics",
    category: "Multi-Doctor & Analytics",
    description: "Interactive daily, monthly & annual SVG bar charts & service breakdowns",
  },
  {
    key: "pharmacy_inventory",
    label: "Full Pharmacy Inventory & CSV Import",
    shortLabel: "Pharmacy Inventory",
    category: "Pharmacy & Channels",
    description: "Stock level indicators, reorder thresholds, restocking & bulk CSV import",
  },
  {
    key: "pharmacist_role",
    label: "Pharmacist Staff Role Access",
    shortLabel: "Pharmacist Role",
    category: "Pharmacy & Channels",
    description: "Dedicated Pharmacist portal access & dispensary workflow",
  },
  {
    key: "whatsapp_reminders",
    label: "WhatsApp Reminders & Link Status",
    shortLabel: "WhatsApp Reminders",
    category: "Pharmacy & Channels",
    description: "WhatsApp link status indicator & patient reminder notifications",
  },
  {
    key: "voice_reminders",
    label: "Automated Voice Confirmation Calls",
    shortLabel: "Voice Reminders",
    category: "Pharmacy & Channels",
    description: "AI-assisted voice appointment confirmation calls",
  },
  {
    key: "online_consultation",
    label: "Online Consultation (Google Meet)",
    shortLabel: "Google Meet Telehealth",
    category: "EMR, Telehealth & Lab",
    description: "Virtual video consultation mode with instant Google Meet links",
  },
  {
    key: "emr_vitals",
    label: "EMR: Vitals & Biometrics Tracking",
    shortLabel: "EMR Vitals",
    category: "EMR, Telehealth & Lab",
    description: "BP, Pulse, Temp, SpO2, Weight, Height, BMI calculator & vitals history",
  },
  {
    key: "emr_history",
    label: "EMR: Medical History & Allergy Alerts",
    shortLabel: "EMR Medical History",
    category: "EMR, Telehealth & Lab",
    description: "Active allergy warning banners, chronic illnesses, surgeries & family history",
  },
  {
    key: "emr_visit_notes",
    label: "EMR: Clinical Examination & Visit Notes",
    shortLabel: "EMR Visit Notes",
    category: "EMR, Telehealth & Lab",
    description: "Chief complaints, clinical findings, differential diagnosis & treatment plan",
  },
  {
    key: "pathology_workflow",
    label: "Pathology & Biopsy Lab Workflow",
    shortLabel: "Pathology & Biopsy",
    category: "EMR, Telehealth & Lab",
    description: "Sample tracking, overdue turnaround alerts, lab entry & diagnostic reports",
  },
  {
    key: "staff_management",
    label: "Clinic Staff Directory & Workforce",
    shortLabel: "Staff Management",
    category: "Clinic Operations",
    description: "Maintain staff profiles, departments, employment status, and monthly compensation",
  },
  {
    key: "expense_management",
    label: "Clinic Expenses & Operating Costs",
    shortLabel: "Expense Management",
    category: "Clinic Operations",
    description: "Record, categorize, and review operating expenses and pending payments",
  },
  {
    key: "booking_form_builder",
    label: "Custom Online Booking Form",
    shortLabel: "Booking Form Builder",
    category: "Clinic Operations",
    description: "Customize clinic booking questions and share the public booking link and QR code",
  },
];

export const DEFAULT_CORE_FEATURE_KEYS: ExistingFeatureKey[] = EXISTING_FEATURES
  .filter((feature) => feature.category === "Core Practice")
  .map((feature) => feature.key);

export const FEATURE_BY_KEY: Record<ExistingFeatureKey, ExistingFeatureDef> = EXISTING_FEATURES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<ExistingFeatureKey, ExistingFeatureDef>
);

export interface DynamicPlan {
  id: string;
  name: string;
  summary: string;
  recommended: boolean;
  limits: {
    doctors: string;
    receptionists: string;
    pharmacists: string;
  };
  features: ExistingFeatureKey[];
}

export interface ClientDatabaseConfig {
  dbName: string;
  dbEngine: "MySQL 8.0 (Isolated Schema)" | "PostgreSQL 16 (Dedicated DB)";
  dbHost: string;
  dbPort: string;
  dbUsername: string;
  dbPasswordMasked: string;
  /** Plaintext is accepted only from the authenticated Super Admin write form; persisted encrypted server-side. */
  dbPassword?: string;
  /** Internal encrypted representation stored in the platform database; never returned to clients. */
  dbPasswordEncrypted?: string;
  isolationMode: "Separate Isolated Database";
  tablesProvisioned: string[];
  storageUsedMb: number;
  provisionedAt: string;
  localDataNamespace: string;
}

export interface ClientTenant {
  id: string;
  clinicName: string;
  doctorName: string;
  specialty: string;
  email: string;
  phone: string;
  city: string;
  subdomain: string;
  customDomain?: string;
  planId: string;
  featureOverrides?: {
    enabled: ExistingFeatureKey[];
    disabled: ExistingFeatureKey[];
  };
  status: "Active" | "Trial" | "Pending" | "Suspended";
  subscription?: {
    state: "trial" | "active" | "past_due" | "cancelled";
    trialEndsAt?: string;
    periodEndsAt?: string;
    gracePeriodDays: number;
    paymentStatus: "paid" | "pending" | "overdue";
    lastPaymentAt?: string;
    notes?: string;
  };
  portalConfig?: {
    brandName?: string;
    logoUrl?: string;
    primaryColor?: string;
    bookingEnabled?: boolean;
    defaultFee?: number;
    bookingFields?: { patientAge?: boolean; reason?: boolean; visitType?: boolean };
  };
  createdAt: string;
  database: ClientDatabaseConfig;
}

export const TENANT_TABLES = [
  "appointments",
  "patients",
  "prescriptions",
  "medicines",
  "pathology_samples",
  "patient_vitals",
  "medical_history",
  "visit_notes",
  "payments",
  "doctor_availability",
  "doctor_overrides",
  "staff_users",
  "clinic_staff_directory",
  "clinic_expenses",
  "clinic_settings",
];

export const DEFAULT_DYNAMIC_PLANS: DynamicPlan[] = [
  {
    id: "plan-solo",
    name: "Solo",
    summary: "Everything a single-doctor practice needs for day-to-day consultations.",
    recommended: false,
    limits: {
      doctors: "1 Doctor",
      receptionists: "1 Receptionist",
      pharmacists: "Catalog only",
    },
    features: [
      "appointments_queue",
      "patients_directory",
      "payments_billing",
      "availability_leave",
      "prescriptions_rx",
      "email_reminders",
      "staff_management",
      "expense_management",
    ],
  },
  {
    id: "plan-multi",
    name: "Multi",
    summary: "For expanding clinics with multiple specialists, pharmacy, and analytics.",
    recommended: true,
    limits: {
      doctors: "Up to 5 Doctors",
      receptionists: "Up to 5 Receptionists",
      pharmacists: "Up to 3 Pharmacists",
    },
    features: [
      "appointments_queue",
      "patients_directory",
      "payments_billing",
      "availability_leave",
      "prescriptions_rx",
      "email_reminders",
      "multi_doctor",
      "per_doctor_schedule",
      "revenue_analytics",
      "pharmacy_inventory",
      "pharmacist_role",
      "whatsapp_reminders",
      "voice_reminders",
      "staff_management",
      "expense_management",
    ],
  },
  {
    id: "plan-full",
    name: "Full",
    summary: "Complete hospital management platform with full EMR, Pathology, and Telehealth.",
    recommended: false,
    limits: {
      doctors: "Up to 15 Doctors",
      receptionists: "Up to 10 Receptionists",
      pharmacists: "Up to 5 Pharmacists",
    },
    features: [
      "appointments_queue",
      "patients_directory",
      "payments_billing",
      "availability_leave",
      "prescriptions_rx",
      "email_reminders",
      "multi_doctor",
      "per_doctor_schedule",
      "revenue_analytics",
      "pharmacy_inventory",
      "pharmacist_role",
      "whatsapp_reminders",
      "voice_reminders",
      "online_consultation",
      "emr_vitals",
      "emr_history",
      "emr_visit_notes",
      "pathology_workflow",
      "staff_management",
      "expense_management",
    ],
  },
];

export const DEFAULT_CLIENTS: ClientTenant[] = [
  {
    id: "CLT-101",
    clinicName: "Happy Morning Piles Clinic",
    doctorName: "Dr. Mahesh Shete",
    specialty: "Proctology & Laparoscopic Surgery",
    email: "dr.shete@happymorningclinic.com",
    phone: "7066747811",
    city: "Pune",
    subdomain: "happymorning",
    customDomain: "happymorningclinic.in",
    planId: "plan-solo",
    status: "Active",
    createdAt: "12 Nov 2026",
    database: {
      dbName: "appointify_db_happymorning",
      dbEngine: "MySQL 8.0 (Isolated Schema)",
      dbHost: "db-node-01.appointify.internal",
      dbPort: "3306",
      dbUsername: "tenant_happymorning",
      dbPasswordMasked: "hm_••••••••••••84a2",
      isolationMode: "Separate Isolated Database",
      tablesProvisioned: TENANT_TABLES,
      storageUsedMb: 42.6,
      provisionedAt: "12 Nov 2026 10:15",
      localDataNamespace: "appointify_tenant_db_CLT-101",
    },
  },
  {
    id: "CLT-102",
    clinicName: "Kolhe Heart & Health Clinic",
    doctorName: "Dr. Tejas Kolhe",
    specialty: "Cardiology & Internal Medicine",
    email: "dr.kolhe@appointifyclinic.com",
    phone: "9876543210",
    city: "Pune",
    subdomain: "drkolhe",
    planId: "plan-full",
    status: "Active",
    createdAt: "18 Nov 2026",
    database: {
      dbName: "appointify_db_drkolhe",
      dbEngine: "MySQL 8.0 (Isolated Schema)",
      dbHost: "db-node-02.appointify.internal",
      dbPort: "3306",
      dbUsername: "tenant_drkolhe",
      dbPasswordMasked: "dk_••••••••••••91f7",
      isolationMode: "Separate Isolated Database",
      tablesProvisioned: TENANT_TABLES,
      storageUsedMb: 118.4,
      provisionedAt: "18 Nov 2026 14:30",
      localDataNamespace: "appointify_tenant_db_CLT-102",
    },
  },
  {
    id: "CLT-103",
    clinicName: "GastroWorld Multispeciality",
    doctorName: "Dr. Nisha Rao",
    specialty: "Gastroenterology & Hepatology",
    email: "care@gastroworld.in",
    phone: "9823456781",
    city: "Mumbai",
    subdomain: "gastroworld",
    customDomain: "gastroworld.in",
    planId: "plan-multi",
    status: "Active",
    createdAt: "24 Nov 2026",
    database: {
      dbName: "appointify_db_gastroworld",
      dbEngine: "PostgreSQL 16 (Dedicated DB)",
      dbHost: "pg-cluster-01.appointify.internal",
      dbPort: "5432",
      dbUsername: "tenant_gastroworld",
      dbPasswordMasked: "gw_••••••••••••33c9",
      isolationMode: "Separate Isolated Database",
      tablesProvisioned: TENANT_TABLES,
      storageUsedMb: 74.2,
      provisionedAt: "24 Nov 2026 09:40",
      localDataNamespace: "appointify_tenant_db_CLT-103",
    },
  },
];

const PLANS_STORAGE_KEY = "appointify_sa_plans_v1";
const CLIENTS_STORAGE_KEY = "appointify_sa_clients_v1";
const ACTIVE_CLIENT_KEY = "appointify_active_client_id";

export interface SuperAdminState {
  plans: DynamicPlan[];
  clients: ClientTenant[];
  activeClientId: string;
}

export function getClientFeatureKeys(client: ClientTenant, plan?: DynamicPlan): ExistingFeatureKey[] {
  const base = plan?.features || [];
  const enabled = client.featureOverrides?.enabled || [];
  const disabled = new Set(client.featureOverrides?.disabled || []);
  return Array.from(new Set([...base, ...enabled])).filter((key) => !disabled.has(key));
}

export function loadSuperAdminState(): SuperAdminState {
  if (typeof window === "undefined") {
    return {
      plans: DEFAULT_DYNAMIC_PLANS,
      clients: DEFAULT_CLIENTS,
      activeClientId: DEFAULT_CLIENTS[1].id,
    };
  }

  let plans = DEFAULT_DYNAMIC_PLANS;
  let clients = DEFAULT_CLIENTS;
  let activeClientId = DEFAULT_CLIENTS[1].id;

  try {
    const rawPlans = localStorage.getItem(PLANS_STORAGE_KEY);
    if (rawPlans) {
      const parsed = JSON.parse(rawPlans);
      if (Array.isArray(parsed) && parsed.length > 0) plans = parsed;
    }

    const rawClients = localStorage.getItem(CLIENTS_STORAGE_KEY);
    if (rawClients) {
      const parsed = JSON.parse(rawClients);
      if (Array.isArray(parsed) && parsed.length > 0) clients = parsed;
    }

    const savedClientId = localStorage.getItem(ACTIVE_CLIENT_KEY);
    if (savedClientId && clients.some((c) => c.id === savedClientId)) {
      activeClientId = savedClientId;
    }
  } catch {
    // fallback to defaults
  }

  return { plans, clients, activeClientId };
}

export function saveSuperAdminPlans(plans: DynamicPlan[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(plans));
  window.dispatchEvent(new Event("appointify:superadmin-updated"));
}

export function saveSuperAdminClients(clients: ClientTenant[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
  window.dispatchEvent(new Event("appointify:superadmin-updated"));
}

export function setActiveTenantClient(client: ClientTenant, plans: DynamicPlan[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACTIVE_CLIENT_KEY, client.id);
  localStorage.setItem("appointify_active_client_json", JSON.stringify(client));
  localStorage.setItem("appointify_feature_overrides", JSON.stringify(client.featureOverrides || { enabled: [], disabled: [] }));
  const assignedPlan = plans.find((p) => p.id === client.planId);
  if (assignedPlan) {
    localStorage.setItem("appointify_plan", assignedPlan.name);
    localStorage.setItem("appointify_plan_id", assignedPlan.id);
  }
  localStorage.setItem(
    "appointify_registration",
    JSON.stringify({
      clinic: client.clinicName,
      doctor: client.doctorName,
      specialty: client.specialty,
      phone: client.phone,
      email: client.email,
      city: client.city,
      subdomain: client.subdomain,
      domain: client.customDomain || "",
      plan: assignedPlan?.name || "Solo",
    })
  );
  window.dispatchEvent(new Event("appointify:superadmin-updated"));
}

export function provisionSeparateClientDatabase(
  clientId: string,
  subdomain: string,
  engine: ClientDatabaseConfig["dbEngine"],
  customDbName?: string,
  customHost?: string
): ClientDatabaseConfig {
  const clientSuffix = clientId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(-12) || "new";
  const cleanSub = subdomain.toLowerCase().replace(/[^a-z0-9]/g, "") || `clinic${clientSuffix}`;
  const dbName = customDbName?.trim() || `appointify_db_${cleanSub}`;
  const dbHost =
    customHost?.trim() ||
    (engine.includes("PostgreSQL")
      ? "pg-cluster-01.appointify.internal"
      : "db-node-01.appointify.internal");
  const dbPort = engine.includes("PostgreSQL") ? "5432" : "3306";
  const namespace = `appointify_tenant_db_${clientId}`;

  return {
    dbName,
    dbEngine: engine,
    dbHost,
    dbPort,
    dbUsername: `tenant_${cleanSub}`,
    dbPasswordMasked: "Not configured",
    isolationMode: "Separate Isolated Database",
    tablesProvisioned: TENANT_TABLES,
    storageUsedMb: 0.4,
    provisionedAt: new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) + " (Just now)",
    localDataNamespace: namespace,
  };
}

export function mapFeaturesToPlanFlags(features: ExistingFeatureKey[], maxDoctorsHint = "1"): PlanFeatures {
  const has = (k: ExistingFeatureKey) => features.includes(k);
  const parsedMax = parseInt(maxDoctorsHint.replace(/[^0-9]/g, ""), 10);
  return {
    multiDoctor: has("multi_doctor"),
    maxDoctors: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : has("multi_doctor") ? 5 : 1,
    doctorPicker: has("multi_doctor"),
    perDoctorSchedule: has("per_doctor_schedule"),
    onlineConsultation: has("online_consultation"),
    revenueAnalytics: has("revenue_analytics"),
    emrVitals: has("emr_vitals"),
    emrHistory: has("emr_history"),
    emrVisitNotes: has("emr_visit_notes"),
    pathology: has("pathology_workflow"),
    pharmacy: has("pharmacy_inventory"),
    whatsappReminders: has("whatsapp_reminders"),
    voiceReminders: has("voice_reminders"),
    emailReminders: has("email_reminders"),
  };
}
