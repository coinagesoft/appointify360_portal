"use client";

import React, { useState } from "react";
import { RevenueSummary, Appointment } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import RevenueChart from "../RevenueChart";
import UpgradeBanner from "../UpgradeBanner";
import {
  IconWallet,
  IconClock,
  IconCheck,
  IconPlus,
  IconCross,
  IconFileText,
} from "../AdminIcons";

interface AdminPaymentsTabProps {
  revenueSummary: RevenueSummary;
  appointments: Appointment[];
}

export default function AdminPaymentsTab({
  revenueSummary,
  appointments,
}: AdminPaymentsTabProps) {
  const { canAccess, clinicName } = useEntitlements();
  const [selectedReceipt, setSelectedReceipt] = useState<Appointment | null>(null);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [patientName, setPatientName] = useState("");
  const [amount, setAmount] = useState("800");
  const [method, setMethod] = useState<"Cash" | "UPI" | "Card">("UPI");
  const [reason, setReason] = useState("Consultation");
  const [toastMessage, setToastMessage] = useState("");

  const transactions = appointments.map((a, i) => ({
    invoice: `INV-20${48 + i}`,
    date: a.date,
    time: a.time,
    patient: a.patientName,
    doctor: a.doctorName,
    reason: a.notes?.slice(0, 32) || "General Consultation",
    method: a.paymentMethod || "UPI",
    amount: a.fee,
    status: a.paymentStatus,
    appointment: a,
  }));

  function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setToastMessage(`Payment of ₹${amount} recorded for ${patientName}`);
    setShowAddPaymentModal(false);
    setTimeout(() => setToastMessage(""), 3000);
  }

  return (
    <div className="tab-pane-fade">
      {/* Header Row */}
      <div className="directory-header-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <h3 className="section-title">Payments &amp; Billing</h3>
          <p className="section-subtitle">
            Monitor collections, pending dues, payment methods, and generate patient receipts.
          </p>
        </div>

        <button
          type="button"
          className="btn-quick-leave"
          onClick={() => setShowAddPaymentModal(true)}
        >
          <IconPlus size={15} />
          <span>Record Payment</span>
        </button>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-box"><IconWallet size={22} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Total Collections</span>
            <strong className="kpi-value">₹{revenueSummary.totalRevenue.toLocaleString("en-IN")}</strong>
            <span className="kpi-meta">All-time settled revenue</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box"><IconWallet size={22} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Today&apos;s Receipts</span>
            <strong className="kpi-value">₹{revenueSummary.todayRevenue.toLocaleString("en-IN")}</strong>
            <span className="kpi-meta">8 consultations paid</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box"><IconClock size={22} /></div>
          <div className="kpi-info">
            <span className="kpi-label">November Billing</span>
            <strong className="kpi-value">₹{revenueSummary.thisMonthRevenue.toLocaleString("en-IN")}</strong>
            <span className="kpi-meta">Current billing cycle</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box"><IconClock size={22} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Pending Dues</span>
            <strong className="kpi-value" style={{ color: "var(--cta)" }}>
              ₹{revenueSummary.pendingReceivables.toLocaleString("en-IN")}
            </strong>
            <span className="kpi-meta">Awaiting settlement</span>
          </div>
        </div>
      </div>

      {/* Revenue Charts */}
      {canAccess("revenueAnalytics") ? (
        <RevenueChart
          dailyData={revenueSummary.daily as any}
          monthlyData={revenueSummary.monthly as any}
          yearlyData={revenueSummary.yearly as any}
        />
      ) : (
        <UpgradeBanner
          featureName="Revenue Analytics & Bar Charts"
          requiredPlan="Multi"
          description="Detailed financial performance charts, daily income breakdowns, and payment method stats are unlocked in Multi and Full plans."
        />
      )}

      {/* Breakdown Widgets */}
      <div className="overview-widgets-grid" style={{ marginBottom: 26 }}>
        <div className="admin-widget-card">
          <h3 className="widget-title">Payment Methods Distribution</h3>
          <p className="widget-subtitle">Collections split across payment channels</p>
          <div className="payment-methods-grid">
            {revenueSummary.paymentMethods.map((pm) => (
              <div key={pm.method} className="method-tile">
                <span className="method-name">{pm.method.split(" ")[0]}</span>
                <strong className="method-amt">₹{pm.amount.toLocaleString("en-IN")}</strong>
                <span className="method-count">{pm.count} payments ({pm.percentage}%)</span>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-widget-card">
          <h3 className="widget-title">Revenue by Service &amp; Procedure</h3>
          <p className="widget-subtitle">Earnings breakdown by clinical category</p>
          <div className="widget-list">
            {revenueSummary.reasonBreakdown.map((r) => (
              <div key={r.reason} className="widget-breakdown-row">
                <div className="breakdown-labels">
                  <strong>{r.reason}</strong>
                  <span>₹{r.revenue.toLocaleString("en-IN")} ({r.count} invoices)</span>
                </div>
                <div className="breakdown-bar-track">
                  <div
                    className="breakdown-bar-fill"
                    style={{ width: `${Math.min(100, Math.round((r.revenue / revenueSummary.totalRevenue) * 100) + 15)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {toastMessage && (
        <div
          style={{
            padding: "10px 16px",
            background: "#ECFDF5",
            color: "#065F46",
            borderRadius: "10px",
            border: "1px solid #A7F3D0",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13.5px",
          }}
        >
          <IconCheck size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Ledger Table */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <div>
            <h4 className="widget-title" style={{ margin: 0, fontSize: 16 }}>Transaction Ledger</h4>
            <span className="results-total-sub">Recent consultations, walk-in receipts and payment settlements</span>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Service / Reason</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th className="th-actions">Action</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.invoice}>
                  <td><strong style={{ color: "var(--primary)" }}>{t.invoice}</strong></td>
                  <td className="cell-datetime">
                    <strong>{t.date}</strong>
                    <span>{t.time}</span>
                  </td>
                  <td><strong>{t.patient}</strong></td>
                  <td>{t.doctor}</td>
                  <td><span className="patient-meta">{t.reason}</span></td>
                  <td><strong style={{ color: "var(--primary-dark)" }}>₹{t.amount}</strong></td>
                  <td><span className="reason-pill">{t.method}</span></td>
                  <td>
                    <span className={`payment-pill ${t.status === "paid" ? "pill-paid" : "pill-pending"}`}>
                      {t.status === "paid" ? "Settled" : "Pending"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="action-pill action-pill-notes"
                      onClick={() => setSelectedReceipt(t.appointment)}
                    >
                      <IconFileText size={13} />
                      <span>Receipt</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showAddPaymentModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "480px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Billing Counter
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>Record Direct Payment</h2>
              </div>
              <button type="button" onClick={() => setShowAddPaymentModal(false)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} style={{ padding: "20px 24px" }}>
              <div className="field" style={{ marginBottom: "14px" }}>
                <label>Patient Name *</label>
                <input className="input" placeholder="e.g. Aarav Mehta" value={patientName} onChange={(e) => setPatientName(e.target.value)} required />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Amount (₹) *</label>
                  <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Payment Method</label>
                  <select className="select" value={method} onChange={(e) => setMethod(e.target.value as any)}>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Cash">Cash at Clinic</option>
                    <option value="Card">Card POS</option>
                  </select>
                </div>
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Service Description</label>
                <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddPaymentModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--secondary)", color: "#fff", border: "none" }}>
                  Confirm &amp; Print Receipt
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Receipt Modal */}
      {selectedReceipt && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "500px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Payment Receipt
                </span>
                <h2 style={{ fontSize: "18px", margin: "2px 0 0" }}>INV-2048</h2>
              </div>
              <button type="button" onClick={() => setSelectedReceipt(null)}>
                <IconCross size={18} />
              </button>
            </div>

            <div style={{ padding: "20px 24px" }}>
              <div style={{ textAlign: "center", borderBottom: "1px dashed #E2E5F8", paddingBottom: "16px", marginBottom: "16px" }}>
                <h3 style={{ fontSize: "17px", color: "var(--primary-dark)", margin: "0 0 4px" }}>{clinicName}</h3>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>Shivajinagar, Pune · GSTIN: 27AABCT9876Q1Z2</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "12.5px", marginBottom: "16px" }}>
                <div>Patient: <strong>{selectedReceipt.patientName}</strong></div>
                <div>Date: <strong>{selectedReceipt.date} {selectedReceipt.time}</strong></div>
                <div>Doctor: <strong>{selectedReceipt.doctorName}</strong></div>
                <div>Mode: <strong>{selectedReceipt.paymentMethod || "UPI"}</strong></div>
              </div>

              <div className="clinic-status-box" style={{ marginBottom: "18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
                  <span>Consultation Fee:</span>
                  <strong>₹{selectedReceipt.fee}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: 800, color: "var(--primary-dark)", borderTop: "1px dashed #D8DCFA", paddingTop: "8px" }}>
                  <span>Total Amount Paid:</span>
                  <span>₹{selectedReceipt.fee}</span>
                </div>
              </div>

              <div className="modal-actions" style={{ justifyContent: "space-between" }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => alert("Receipt sent via WhatsApp & Email")}>
                  💬 Share Receipt
                </button>
                <button type="button" className="btn btn-primary btn-sm" style={{ background: "var(--primary)", color: "#fff", border: "none" }} onClick={() => setSelectedReceipt(null)}>
                  Close Receipt
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
