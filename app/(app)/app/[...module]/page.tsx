"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RevenueSummary } from "@/components/admin/types";
import { useClinicData, type ClinicDataScope } from "@/lib/use-clinic-data";

import AdminAppointmentsTab from "@/components/admin/tabs/AdminAppointmentsTab";
import AdminPatientsTab from "@/components/admin/tabs/AdminPatientsTab";
import AdminPaymentsTab from "@/components/admin/tabs/AdminPaymentsTab";
import AdminAvailabilityTab from "@/components/admin/tabs/AdminAvailabilityTab";
import AdminMedicinesTab from "@/components/admin/tabs/AdminMedicinesTab";
import AdminPathologyTab from "@/components/admin/tabs/AdminPathologyTab";

function ModuleContent() {
  const params = useParams<{ module: string[] }>();
  const moduleName = params?.module?.[0] || "";
  const scope: ClinicDataScope =
    moduleName === "appointments" ||
    moduleName === "patients" ||
    moduleName === "payments" ||
    moduleName === "availability" ||
    moduleName === "medicines" ||
    moduleName === "pathology"
      ? moduleName
      : "availability";
  const data = useClinicData(scope);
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

  if (data.loading) {
    return <section className="dash-panel gallery-skeleton" style={{ minHeight: "400px" }} />;
  }

  const apiError = data.error ? (
    <div
      role="alert"
      className="admin-alert alert-error"
      style={{ marginBottom: 16, whiteSpace: "pre-line" }}
    >
      {data.error}
    </div>
  ) : null;

  switch (moduleName) {
    case "appointments":
      return (
        <>
          {apiError}
          <AdminAppointmentsTab
            appointments={data.appointments}
            patients={data.patients}
            pathologySamples={data.pathologySamples}
            doctors={data.doctors}
            medicines={data.medicines}
            currentUserName={data.user?.name || ""}
            onCreatePatient={data.createPatient}
            onUpdatePatient={data.updatePatient}
            onSavePrescription={data.savePrescription}
            onUpdateAppointment={data.updateAppointment}
            onAddAppointment={data.addAppointment}
            onDeleteAppointment={data.deleteAppointment}
          />
        </>
      );

    case "patients":
      return (
        <>
          {apiError}
          <AdminPatientsTab
            patients={data.patients}
            appointments={data.appointments}
            pathologySamples={data.pathologySamples}
            medicines={data.medicines}
            onAddPatient={data.addPatient}
            onUpdatePatient={data.updatePatient}
            onSavePrescription={data.savePrescription}
          />
        </>
      );

    case "payments":
      return (
        <>
          {apiError}
          <AdminPaymentsTab
            revenueSummary={data.revenueSummary || emptyRevenue}
            appointments={data.appointments}
          />
        </>
      );

    case "availability":
      return (
        <>
          {apiError}
          <AdminAvailabilityTab />
        </>
      );

    case "medicines":
      return (
        <>
          {apiError}
          <AdminMedicinesTab
            medicines={data.medicines}
            categories={data.medicineCategories}
            onAddMedicine={data.addMedicine}
            onUpdateMedicine={data.updateMedicine}
            onDeleteMedicine={data.deleteMedicine}
            onAddCategory={data.addMedicineCategory}
            onUpdateCategory={data.updateMedicineCategory}
            onDeleteCategory={data.deleteMedicineCategory}
          />
        </>
      );

    case "pathology":
      return (
        <>
          {apiError}
          <AdminPathologyTab
            samples={data.pathologySamples}
            doctors={data.doctors}
            onAddSample={data.addPathologySample}
            onUpdateSample={data.updatePathologySample}
          />
        </>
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
