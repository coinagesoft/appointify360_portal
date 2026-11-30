"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  initialAppointments,
  initialPatients,
  initialRevenueSummary,
  initialPathologySamples,
  initialMedicines,
  initialAvailability,
} from "@/fixtures/dashboard";
import {
  Appointment,
  PatientRecord,
  MedicineInventoryItem,
  PathologySample,
} from "@/components/admin/types";

import AdminAppointmentsTab from "@/components/admin/tabs/AdminAppointmentsTab";
import AdminPatientsTab from "@/components/admin/tabs/AdminPatientsTab";
import AdminPaymentsTab from "@/components/admin/tabs/AdminPaymentsTab";
import AdminAvailabilityTab from "@/components/admin/tabs/AdminAvailabilityTab";
import AdminMedicinesTab from "@/components/admin/tabs/AdminMedicinesTab";
import AdminPathologyTab from "@/components/admin/tabs/AdminPathologyTab";

function ModuleContent() {
  const params = useParams<{ module: string[] }>();
  const moduleName = params?.module?.[0] || "";

  // Shared state across the session
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [patients, setPatients] = useState<PatientRecord[]>(initialPatients);
  const [medicines, setMedicines] = useState<MedicineInventoryItem[]>(initialMedicines);
  const [pathologySamples, setPathologySamples] = useState<PathologySample[]>(initialPathologySamples);
  const [revenueSummary] = useState(initialRevenueSummary);

  function handleUpdateAppointment(updated: Appointment) {
    setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  }

  function handleAddAppointment(newAppt: Appointment) {
    setAppointments((prev) => [newAppt, ...prev]);
  }

  function handleDeleteAppointment(id: string) {
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  }

  function handleAddPatient(newPatient: PatientRecord) {
    setPatients((prev) => [newPatient, ...prev]);
  }

  function handleUpdatePatient(updated: PatientRecord) {
    setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }

  function handleAddMedicine(newItem: MedicineInventoryItem) {
    setMedicines((prev) => [newItem, ...prev]);
  }

  function handleUpdateMedicine(updated: MedicineInventoryItem) {
    setMedicines((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  }

  function handleAddPathologySample(newSample: PathologySample) {
    setPathologySamples((prev) => [newSample, ...prev]);
  }

  function handleUpdatePathologySample(updated: PathologySample) {
    setPathologySamples((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  switch (moduleName) {
    case "appointments":
      return (
        <AdminAppointmentsTab
          appointments={appointments}
          patients={patients}
          onUpdateAppointment={handleUpdateAppointment}
          onAddAppointment={handleAddAppointment}
          onDeleteAppointment={handleDeleteAppointment}
        />
      );

    case "patients":
      return (
        <AdminPatientsTab
          patients={patients}
          onAddPatient={handleAddPatient}
          onUpdatePatient={handleUpdatePatient}
        />
      );

    case "payments":
      return (
        <AdminPaymentsTab
          revenueSummary={revenueSummary}
          appointments={appointments}
        />
      );

    case "availability":
      return <AdminAvailabilityTab initialData={initialAvailability} />;

    case "medicines":
      return (
        <AdminMedicinesTab
          medicines={medicines}
          onAddMedicine={handleAddMedicine}
          onUpdateMedicine={handleUpdateMedicine}
        />
      );

    case "pathology":
      return (
        <AdminPathologyTab
          samples={pathologySamples}
          onAddSample={handleAddPathologySample}
          onUpdateSample={handleUpdatePathologySample}
        />
      );

    default:
      return (
        <section className="dash-panel" style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: "36px", marginBottom: "14px" }}>❓</div>
          <h2 style={{ fontSize: "22px", color: "var(--primary-dark)", margin: "0 0 8px" }}>
            View Not Found
          </h2>
          <p style={{ color: "var(--muted)", marginBottom: "20px" }}>
            The requested admin module does not exist or has been moved.
          </p>
          <Link href="/app" className="btn btn-primary" style={{ background: "var(--primary)", color: "#fff" }}>
            Back to Overview
          </Link>
        </section>
      );
  }
}

export default function ModulePage() {
  return (
    <Suspense fallback={<section className="dash-panel gallery-skeleton" style={{ minHeight: "400px" }} />}>
      <ModuleContent />
    </Suspense>
  );
}
