"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  initialAppointments,
  initialPatients,
  initialRevenueSummary,
  initialPathologySamples,
} from "@/fixtures/dashboard";
import { Appointment, PatientRecord, PrescriptionRecord } from "@/components/admin/types";
import AdminOverviewTab from "@/components/admin/tabs/AdminOverviewTab";
import AdminBookAppointmentModal from "@/components/admin/AdminBookAppointmentModal";
import PrescriptionModal from "@/components/admin/PrescriptionModal";
import PatientHistoryModal from "@/components/admin/PatientHistoryModal";

export default function OverviewPage() {
  const router = useRouter();

  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [patients, setPatients] = useState<PatientRecord[]>(initialPatients);
  const [revenueSummary] = useState(initialRevenueSummary);
  const [pathologySamples] = useState(initialPathologySamples);

  // Modals
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [rxTarget, setRxTarget] = useState<Appointment | null>(null);
  const [historyTarget, setHistoryTarget] = useState<PatientRecord | null>(null);
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  function handleAddAppointment(newAppt: Appointment) {
    setAppointments((prev) => [newAppt, ...prev]);
    setShowWalkInModal(false);
    showToast(`Walk-in appointment added for ${newAppt.patientName}`);
  }

  return (
    <>
      <AdminOverviewTab
        appointments={appointments}
        patients={patients}
        revenueSummary={revenueSummary}
        pathologySamples={pathologySamples}
        onQuickBook={() => setShowWalkInModal(true)}
        onPrescribe={(appt) => setRxTarget(appt)}
        onOpenHistory={(patient) => setHistoryTarget(patient)}
        onNavigateTab={(tabId) => router.push(`/app/${tabId}`)}
      />

      {/* Walk-in Modal */}
      {showWalkInModal && (
        <AdminBookAppointmentModal
          initialDate="2026-11-27"
          onClose={() => setShowWalkInModal(false)}
          onBook={handleAddAppointment}
        />
      )}

      {/* Prescription Modal */}
      {rxTarget && (
        <PrescriptionModal
          appointment={rxTarget}
          onClose={() => setRxTarget(null)}
          onSave={(rx) => {
            setRxTarget(null);
            showToast(`Prescription saved and sent for ${rx.patientName}`);
          }}
        />
      )}

      {/* EMR / History Modal */}
      {historyTarget && (
        <PatientHistoryModal
          patient={historyTarget}
          onClose={() => setHistoryTarget(null)}
          onPrescribe={(p) => {
            setHistoryTarget(null);
            setRxTarget({
              id: `A-${Date.now()}`,
              date: "2026-11-27",
              time: "12:00",
              patientName: p.name,
              patientPhone: p.phone,
              patientAge: p.age,
              patientGender: p.gender,
              doctorName: "Dr. Tejas Kolhe",
              doctorSlug: "tejas-kolhe",
              visitType: "Follow-up",
              consultationMode: "In-Clinic (Offline)",
              status: "confirmed",
              paymentStatus: "paid",
              fee: 800,
            });
          }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
