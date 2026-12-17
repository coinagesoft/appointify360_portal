export type PlanName = "Solo" | "Multi" | "Full";
export type StaffRole = "doctor" | "receptionist" | "pharmacist";

export type AdminTabType =
  | "overview"
  | "appointments"
  | "patients"
  | "payments"
  | "availability"
  | "medicines"
  | "pathology"
  | "staff"
  | "expenses";

export interface DoctorProfile {
  id: string;
  name: string;
  slug: string;
  specialty: string;
  qualification: string;
  experience: string;
  avatar: string;
  color: string;
  phone?: string;
  email?: string;
}

export interface Appointment {
  id: string;
  date: string;
  time: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  patientAge?: number;
  patientGender?: "Male" | "Female" | "Other" | "Not recorded";
  doctorName: string;
  doctorSlug: string;
  visitType: "First Visit" | "Follow-up";
  consultationMode: "In-Clinic (Offline)" | "Online Video (Google Meet)";
  meetLink?: string;
  status: "confirmed" | "completed" | "cancelled" | "no-show";
  paymentStatus: "paid" | "pending" | "refunded";
  paymentMethod?: "Cash" | "UPI" | "Card" | "NetBanking" | "Razorpay" | "Pending";
  fee: number;
  notes?: string;
  formResponses?: { label: string; value: string }[];
  reason?: string;
  location?: string;
  createdAt?: string;
  prescriptionId?: string;
}

export interface VitalsRecord {
  id: string;
  date: string;
  bpSystolic: number;
  bpDiastolic: number;
  pulse: number;
  temperature: number; // in °F
  spO2: number; // in %
  respiratoryRate: number;
  weightKg: number;
  heightCm: number;
  bmi: number;
  bloodSugarMgDl?: number;
  recordedBy: string;
}

export interface MedicalHistory {
  allergies: string[];
  chronicConditions: string[];
  pastSurgeries: string[];
  familyHistory: string[];
  lifestyleHabits: string[];
  currentMedications: string[];
  bloodGroup: string;
}

export interface VisitNote {
  id: string;
  appointmentId?: string;
  date: string;
  doctorName: string;
  chiefComplaint: string;
  clinicalFindings: string;
  differentialDiagnosis: string;
  treatmentPlan: string;
  internalDoctorNotes?: string;
  template?: string;
  status?: "draft" | "final";
  amendments?: {
    date: string;
    doctorName: string;
    reason: string;
    previousVersion: {
      chiefComplaint: string;
      clinicalFindings: string;
      differentialDiagnosis: string;
      treatmentPlan: string;
      internalDoctorNotes?: string;
    };
  }[];
}

export interface PatientRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  age: number;
  gender: "Male" | "Female" | "Other" | "Not recorded";
  bloodGroup: string;
  address: string;
  lastVisitDate: string;
  totalVisits: number;
  outstandingBalance: number;
  nextFollowUpDate?: string;
  vitalsHistory: VitalsRecord[];
  medicalHistory: MedicalHistory;
  visitNotes: VisitNote[];
}

export interface PrescriptionMedicineItem {
  id: string;
  name: string;
  potency: string;
  dosageSchedule: "1-0-1" | "1-1-1" | "1-0-0" | "0-1-0" | "0-0-1" | "1-1-0" | "0-1-1" | string;
  timing: "Before food" | "After food" | "With food" | "Any time" | "";
  duration: string;
  quantity: string;
  instructions?: string;
}

export interface PrescriptionRecord {
  id: string;
  appointmentId?: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  patientAge?: number;
  patientGender?: string;
  doctorName: string;
  date: string;
  diagnosis: string;
  medicines: PrescriptionMedicineItem[];
  dietAdvice: string;
  followUpInstructions?: string;
  followUpDate: string;
  letterhead?: PrescriptionLetterhead;
  template?: "classic" | "modern" | "minimal";
}

export interface PrescriptionLetterhead {
  clinicName: string;
  doctorName: string;
  qualification: string;
  address: string;
  phone: string;
  footer: string;
}

export interface MedicineInventoryItem {
  id: string;
  name: string;
  genericName: string;
  category: string;
  form: string;
  potency: string;
  currentStock: number;
  unitPrice: number;
  reorderLevel: number;
  status: "In Stock" | "Low Stock" | "Out of Stock" | "Not Tracked";
  lastRestocked?: string;
  notes?: string;
}

export interface PathologySample {
  id: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientPhone: string;
  testName: string;
  sampleType: "Blood" | "Tissue Biopsy" | "Urine" | "Stool" | "Fluid";
  orderedByDoctor: string;
  collectionDate: string;
  expectedDate: string;
  turnaroundStatus: "Ordered" | "Collected" | "In Lab" | "Report Ready" | "Overdue";
  isOverdue: boolean;
  resultSummary?: string;
  normalRange?: string;
  findings?: string;
  labTechnician?: string;
  reportDate?: string;
}

export interface RevenueDailyItem {
  date: string;
  label: string;
  dayNum: number;
  revenue: number;
  bookings: number;
  isToday?: boolean;
}

export interface RevenueMonthlyItem {
  month: string;
  monthIndex: number;
  revenue: number;
  bookings: number;
}

export interface RevenueYearlyItem {
  year: number;
  revenue: number;
  bookings: number;
}

export interface RevenueSummary {
  totalRevenue: number;
  todayRevenue: number;
  thisMonthRevenue: number;
  thisYearRevenue: number;
  pendingReceivables: number;
  paymentMethods: { method: string; count: number; amount: number; percentage: number }[];
  reasonBreakdown: { reason: string; count: number; revenue: number }[];
  daily: RevenueDailyItem[];
  monthly: RevenueMonthlyItem[];
  yearly: RevenueYearlyItem[];
}

export interface AdminStats {
  totalRevenue: number;
  totalAppointments: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  registeredPatients: number;
  pendingReceivables: number;
}

export interface PathologyStats {
  total: number;
  collected: number;
  inLab: number;
  reportReady: number;
  overdue: number;
}

export interface DoctorAvailability {
  doctorSlug: string;
  slotDurationMinutes: number;
  weeklySchedule: {
    day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
    active: boolean;
    morningStart: string;
    morningEnd: string;
    eveningStart: string;
    eveningEnd: string;
  }[];
  leaveDays: { id: string; date: string; reason: string }[];
  location: string;
}
