"use client";

import React from "react";
import { Appointment, PatientRecord, RevenueSummary, PathologySample } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import RevenueChart from "../RevenueChart";
import {
  IconWallet,
  IconCalendar,
  IconUsers,
  IconClock,
  IconMicroscope,
  IconArrowRight,
} from "../AdminIcons";

interface AdminOverviewTabProps {
  appointments: Appointment[];
  patients: PatientRecord[];
  revenueSummary: RevenueSummary;
  pathologySamples: PathologySample[];
  availabilityOverrideCount: number;
  onNavigateTab: (tabId: string) => void;
}

export default function AdminOverviewTab({
  appointments,
  patients,
  revenueSummary,
  pathologySamples,
  availabilityOverrideCount,
  onNavigateTab,
}: AdminOverviewTabProps) {
  const { hasFeature } = useEntitlements();

  const overduePathology = pathologySamples.filter((s) => s.isOverdue);
  const confirmedCount = appointments.filter((a) => a.status === "confirmed").length;
  const completedCount = appointments.filter((a) => a.status === "completed").length;
  const cancelledCount = appointments.filter((a) => a.status === "cancelled").length;
  const cancellationRate = appointments.length > 0 ? Math.round((cancelledCount / appointments.length) * 100) : 0;
  const avgFee = appointments.length > 0
    ? Math.round(appointments.reduce((acc, a) => acc + a.fee, 0) / appointments.length)
    : 0;

  const totalReasonVisits = revenueSummary.reasonBreakdown.reduce((sum, r) => sum + r.count, 0) || 1;

  return (
    <div className="tab-pane-fade">
      {/* 4 Top KPI Metric Cards */}
      <div className="admin-kpi-grid">
        {hasFeature("payments_billing") && <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconWallet size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Revenue</span>
            <strong className="kpi-value">₹{revenueSummary.totalRevenue.toLocaleString("en-IN")}</strong>
            <span className="kpi-meta">Paid consultations: {confirmedCount + completedCount}</span>
          </div>
        </div>}

        {hasFeature("appointments_queue") && <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconCalendar size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Appointments</span>
            <strong className="kpi-value">{appointments.length}</strong>
            <span className="kpi-meta">{confirmedCount} confirmed &bull; {completedCount} completed</span>
          </div>
        </div>}

        {hasFeature("patients_directory") && <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconUsers size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Registered Patients</span>
            <strong className="kpi-value">{patients.length}</strong>
            <span className="kpi-meta">Unique contact profiles</span>
          </div>
        </div>}

        {hasFeature("payments_billing") && <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconClock size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Pending Receivables</span>
            <strong className="kpi-value">₹{revenueSummary.pendingReceivables.toLocaleString("en-IN")}</strong>
            <span className="kpi-meta">Awaiting payment settlement</span>
          </div>
        </div>}
      </div>

      {/* Pathology & Biopsy Turnaround Summary Card */}
      {hasFeature("pathology_workflow") && overduePathology.length > 0 && (
        <div
          style={{
            margin: "16px 0 24px",
            padding: "16px 20px",
            borderRadius: 14,
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#FEE2E2",
                color: "#DC2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <IconMicroscope size={22} />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#1F2278" }}>
                Pathology &amp; Biopsy Turnaround
              </h4>
              <p style={{ margin: "2px 0 0", fontSize: 13.5, color: "#475569" }}>
                <strong style={{ color: "#DC2626" }}>{overduePathology.length} overdue</strong> (past expected date).{" "}
                <span>
                  {overduePathology[0].patientName} — {overduePathology[0].testName}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("pathology")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 14px",
              borderRadius: 8,
              background: "#DC2626",
              color: "#fff",
              fontSize: 13,
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
            }}
          >
            <span>View Pathology Tab</span>
            <IconArrowRight size={15} />
          </button>
        </div>
      )}

      {/* Interactive SVG Revenue Trends Chart (Multi & Full Plans) */}
      {hasFeature("revenue_analytics") && (
        <RevenueChart
          dailyData={revenueSummary.daily}
          monthlyData={revenueSummary.monthly}
          yearlyData={revenueSummary.yearly}
        />
      )}

      {/* Two Side Breakdown Widgets */}
      <div className="overview-widgets-grid" style={{ marginBottom: 26 }}>
        {/* Consultation Reasons Breakdown */}
        {hasFeature("appointments_queue") && <div className="admin-widget-card">
          <h3 className="widget-title">Consultations by Health Concern</h3>
          <p className="widget-subtitle">Primary concerns treated at the clinic</p>

          <div className="widget-list">
            {revenueSummary.reasonBreakdown.length === 0 ? (
              <div className="widget-empty-note">
                No consultations recorded yet. Health concern breakdown will appear once appointments are booked.
              </div>
            ) : (
              revenueSummary.reasonBreakdown.map((item) => {
                const percent = Math.round((item.count / totalReasonVisits) * 100);
                return (
                  <div key={item.reason} className="widget-breakdown-row">
                    <div className="breakdown-labels">
                      <strong>{item.reason}</strong>
                      <span>
                        {item.count} patients ({percent}%)
                      </span>
                    </div>
                    <div className="breakdown-bar-track">
                      <div
                        className="breakdown-bar-fill"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>}

        {/* Payment Methods & Clinic Status Breakdown */}
        {(hasFeature("payments_billing") || hasFeature("availability_leave") || hasFeature("appointments_queue")) && <div className="admin-widget-card">
          {hasFeature("payments_billing") && <>
          <h3 className="widget-title">Payment Methods &amp; Status</h3>
          <p className="widget-subtitle">Breakdown of patient transactions</p>

          {revenueSummary.paymentMethods.length === 0 ? (
            <div className="widget-empty-note" style={{ marginBottom: "16px" }}>
              No payment transactions recorded yet.
            </div>
          ) : (
            <div className="payment-methods-grid">
              {revenueSummary.paymentMethods.map((m) => (
                <div key={m.method} className="method-tile">
                  <span className="method-name">{m.method.split(" ")[0]}</span>
                  <strong className="method-amt">₹{m.amount.toLocaleString("en-IN")}</strong>
                  <span className="method-count">{m.count} payments</span>
                </div>
              ))}
            </div>
          )}

          </>}

          <div className="clinic-status-box">
            <h4>Doctor Schedule Highlights:</h4>
            <ul>
              {hasFeature("availability_leave") && <li>
                <strong>Active Leave Overrides:</strong> {availabilityOverrideCount} dates configured
              </li>}
              {hasFeature("appointments_queue") && <li>
                <strong>Cancellation Rate:</strong> {cancellationRate}%
              </li>}
              <li>
                <strong>Average Consultation Fee:</strong> ₹{avgFee}
              </li>
            </ul>
          </div>
        </div>}
      </div>

      {/* Today's Appointments Queue Table */}
      {/* <div className="admin-table-card">
        <div className="card-table-title-bar">
          <div>
            <h3 className="widget-title" style={{ margin: 0 }}>Today&apos;s Appointments Queue</h3>
            <span className="results-total-sub">{todayLabel} &bull; {todayAppts.length} consultations scheduled</span>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-quick-leave" onClick={onQuickBook}>
              <IconPlus size={15} />
              <span>Walk-in</span>
            </button>
            <button type="button" className="btn-reload" onClick={() => onNavigateTab("appointments")}>
              View Full Queue →
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Type &amp; Mode</th>
                <th>Status</th>
                <th>Payment</th>
                <th className="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {todayAppts.map((appt) => {
                const patient = patientFromAppointment(appt, patients, appointments);
                return (
                  <tr key={appt.id}>
                    <td className="cell-datetime">
                      <strong>{appt.time}</strong>
                      <span>{appt.date}</span>
                    </td>
                    <td>
                      <div className="cell-patient">
                        <div className="patient-name-row">
                          <button
                            type="button"
                            className="patient-name-link"
                            onClick={() => onOpenHistory(patient)}
                          >
                            {appt.patientName}
                          </button>
                        </div>
                        <span className="patient-meta">
                          {appt.patientPhone} &bull; {appt.patientAge ? `${appt.patientAge} yrs` : "Age not recorded"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <DoctorCell doctorSlug={appt.doctorSlug} doctorName={appt.doctorName} doctors={doctors} />
                    </td>
                    <td>
                      <span className="reason-pill">{appt.visitType}</span>
                      <div className="cell-patient-note">
                        {appt.consultationMode.includes("Online") ? "💻 Google Meet" : "🏥 In-Clinic"}
                      </div>
                    </td>
                    <td>
                      <span className={`status-dropdown status-${appt.status}`}>
                        {appt.status}
                      </span>
                    </td>
                    <td>
                      <div className="cell-payment-wrap">
                        <span className={`payment-pill ${appt.paymentStatus === "paid" ? "pill-paid" : "pill-pending"}`}>
                          {appt.paymentStatus === "paid" ? `₹${appt.fee} Paid` : `₹${appt.fee} Pending`}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="cell-actions-wrap">
                        <button
                          type="button"
                          className="action-pill action-pill-rx"
                          onClick={() => onPrescribe(appt)}
                        >
                          <IconPill size={13} />
                          <span>Rx</span>
                        </button>
                        <button
                          type="button"
                          className="action-pill action-pill-notes"
                          onClick={() => onOpenHistory(patient)}
                        >
                          <IconFileText size={13} />
                          <span>EMR</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div> */}
    </div>
  );
}
