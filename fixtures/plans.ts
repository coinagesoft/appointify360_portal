export type PlanName = "Solo" | "Multi" | "Full";

export const plans = [
  {
    name: "Solo" as PlanName,
    summary: "Everything a single-doctor practice needs for day-to-day consultations.",
    features: [
      "1 Doctor & Single Consultation Schedule",
      "Appointments, Walk-in Queue & Patients",
      "Invoicing & Direct Billing Settlement",
      "Prescription (Rx) Letterhead & Medicine Catalog",
      "Availability Timetable & Leave Blocks",
      "Automated Email Reminders",
    ],
  },
  {
    name: "Multi" as PlanName,
    summary: "For expanding clinics with multiple specialists, pharmacy, and analytics.",
    features: [
      "Up to 5 Doctors with Per-Doctor Schedules",
      "Revenue Analytics & Performance Bar Charts",
      "Pharmacy & Stock Inventory with Reorder Alerts",
      "Dedicated Pharmacist Staff Login & Role",
      "WhatsApp & Automated Voice Confirmation Calls",
      "All Solo features included",
    ],
  },
  {
    name: "Full" as PlanName,
    summary: "Complete hospital management platform with full EMR, Pathology, and Telehealth.",
    features: [
      "Up to 15 Doctors & Super Admin Access",
      "Online Google Meet Video Consultations",
      "Complete EMR: Vitals Tracking & Allergy Alerts",
      "Clinical Examination Notes & Diagnoses",
      "Pathology & Biopsy Lab Workflow with Overdue Alerts",
      "All Multi features included",
    ],
  },
] as const;

export const planLimits: Record<PlanName, { doctors: string; receptionists: string; pharmacists: string }> = {
  Solo: { doctors: "1 Doctor", receptionists: "1 Receptionist", pharmacists: "Catalog only" },
  Multi: { doctors: "Up to 5 Doctors", receptionists: "Up to 5 Receptionists", pharmacists: "Up to 3 Pharmacists" },
  Full: { doctors: "Up to 15 Doctors", receptionists: "Up to 10 Receptionists", pharmacists: "Up to 5 Pharmacists" },
};
