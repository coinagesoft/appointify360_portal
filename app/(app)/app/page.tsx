"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Appointment, PatientRecord, RevenueSummary, VitalsRecord } from "@/components/admin/types";
import { useClinicData } from "@/lib/use-clinic-data";
import { useEntitlements } from "@/lib/entitlements-context";
import AdminOverviewTab from "@/components/admin/tabs/AdminOverviewTab";
import AdminBookAppointmentModal from "@/components/admin/AdminBookAppointmentModal";
import PrescriptionModal from "@/components/admin/PrescriptionModal";
import PatientHistoryModal from "@/components/admin/PatientHistoryModal";

export default function OverviewPage() {
  const router = useRouter();
  const { role, hasFeature, isReady } = useEntitlements();
  const pharmacistUnavailable = role === "Pharmacist" && !hasFeature("pharmacist_role");
  const pharmacistHome = role === "Pharmacist" && !pharmacistUnavailable;
  useEffect(() => {
    if (!isReady) return;
    if (pharmacistUnavailable) router.replace("/login");
    else if (pharmacistHome) router.replace("/admin/medicines");
  }, [isReady, pharmacistHome, pharmacistUnavailable, router]);
  const data = useClinicData("overview");
  const emptyRevenue: RevenueSummary = {
    totalRevenue: 0,
    todayRevenue: 0,
    thisMonthRevenue: 0,
    thisYearRevenue: 0,
    pendingReceivables: 0,
    paymentMethods: [],
    reasonBreakdown: [],
    daily: [],
    monthly: [],
    yearly: [],
  };

  // Modals
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [rxTarget, setRxTarget] = useState<Appointment | null>(null);
  const [rxVitals, setRxVitals] = useState<VitalsRecord | undefined>(undefined);
  const [rxAllergies, setRxAllergies] = useState<string[]>([]);
  const [historyTarget, setHistoryTarget] = useState<PatientRecord | null>(null);
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  async function handleAddAppointment(newAppt: Appointment) {
    const saved = await data.addAppointment(newAppt);
    if (!saved) {
      showToast("The appointment could not be saved. Check the error message and try again.");
      return;
    }
    setShowWalkInModal(false);
    showToast(`Walk-in appointment added for ${newAppt.patientName}`);
  }

  if (!isReady) return <section className="dash-panel gallery-skeleton" style={{ minHeight: "400px" }} />;
  if (pharmacistUnavailable) return null;
  if (pharmacistHome) return <section className="dash-panel gallery-skeleton" style={{ minHeight: "180px", display: "grid", placeItems: "center" }}>Opening Medicines &amp; Inventory…</section>;
  if (data.loading) {
    return <section className="dash-panel gallery-skeleton" style={{ minHeight: "400px" }} />;
  }

  return (
    <>
      {data.error && (
        <div
          role="alert"
          className="admin-alert alert-error"
          style={{ marginBottom: 16, whiteSpace: "pre-line" }}
        >
          {data.error}
        </div>
      )}
      <AdminOverviewTab
        appointments={data.appointments}
        patients={data.patients}
        revenueSummary={data.revenueSummary || emptyRevenue}
        pathologySamples={data.pathologySamples}
        availabilityOverrideCount={data.availabilityOverrides.length}
        onNavigateTab={(tabId) => router.push(`/admin/${tabId}`)}
      />

      {/* Walk-in Modal */}
      {showWalkInModal && (
        <AdminBookAppointmentModal
          initialDate={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())}
          doctors={data.doctors}
          appointments={data.appointments}
          fallbackDoctor={{
            name: data.appointments.find((appointment) => appointment.doctorName && appointment.doctorName !== "Unassigned")?.doctorName || data.user?.name || "Clinic Doctor",
            slug: data.appointments.find((appointment) => appointment.doctorSlug)?.doctorSlug || data.user?.doctorSlug || "",
          }}
          onClose={() => setShowWalkInModal(false)}
          onBook={handleAddAppointment}
        />
      )}

      {/* Prescription Modal */}
      {rxTarget && (
        <PrescriptionModal
          appointment={rxTarget}
          latestVitals={rxVitals}
          patientAllergies={rxAllergies}
          medicineOptions={data.medicines}
          onClose={() => {
            setRxTarget(null);
            setRxVitals(undefined);
            setRxAllergies([]);
          }}
          onSave={async (rx) => {
            const result = await data.savePrescription(rx);
            if (!result) {
              showToast("The prescription could not be saved. Check the error message and try again.");
              return false;
            }
            if (!result.emailSent) return result;
            setRxTarget(null);
            setRxVitals(undefined);
            setRxAllergies([]);
            showToast(`Prescription saved and emailed to ${rx.patientEmail}`);
            return result;
          }}
        />
      )}

      {/* EMR / History Modal */}
      {historyTarget && (
        <PatientHistoryModal
          patient={historyTarget}
          appointments={data.appointments}
          pathologySamples={data.pathologySamples}
          onClose={() => setHistoryTarget(null)}
          onUpdatePatient={async (updated) => {
            const patient = updated.id ? updated : { ...updated, id: `PAT-${Date.now()}` };
            if (updated.id) {
              const saved = await data.updatePatient(patient);
              if (saved) setHistoryTarget(patient);
              else showToast("Clinical records could not be saved.");
              return saved;
            }
            const created = await data.createPatient(patient);
            if (created) setHistoryTarget(created);
            else showToast("Clinical records could not be saved.");
            return Boolean(created);
          }}
          onPrescribe={(p) => {
            setHistoryTarget(null);
            setRxVitals(p.vitalsHistory[0]);
            setRxAllergies(p.medicalHistory.allergies);
            setRxTarget({
              id: "",
              date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
              time: "12:00",
              patientName: p.name,
              patientPhone: p.phone,
              patientEmail: p.email,
              patientAge: p.age,
              patientGender: p.gender,
              doctorName: data.user?.name || "Unassigned",
              doctorSlug: data.user?.doctorSlug || "",
              visitType: "Follow-up",
              consultationMode: "In-Clinic (Offline)",
              status: "confirmed",
              paymentStatus: "paid",
              fee: 0,
            });
          }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
