"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import { initialDoctors } from "@/fixtures/dashboard";
import { IconCross, IconCalendar, IconClock, IconVideo, IconBuilding } from "./AdminIcons";

interface AdminBookAppointmentModalProps {
  initialDate?: string;
  onClose: () => void;
  onBook: (appointment: Appointment) => void;
}

export default function AdminBookAppointmentModal({
  initialDate,
  onClose,
  onBook,
}: AdminBookAppointmentModalProps) {
  const { plan, canAccess } = useEntitlements();

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientAge, setPatientAge] = useState("32");
  const [patientGender, setPatientGender] = useState<"Male" | "Female" | "Other">("Male");
  const [doctorSlug, setDoctorSlug] = useState(initialDoctors[0].slug);
  const [visitType, setVisitType] = useState<"First Visit" | "Follow-up">("First Visit");
  const [consultationMode, setConsultationMode] = useState<"In-Clinic (Offline)" | "Online Video (Google Meet)">("In-Clinic (Offline)");
  const [date, setDate] = useState(initialDate || "2026-11-27");
  const [time, setTime] = useState("12:30");
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "UPI" | "Card">("Cash");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "pending">("pending");
  const [notes, setNotes] = useState("");

  const selectedDoctor = initialDoctors.find((d) => d.slug === doctorSlug) || initialDoctors[0];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim() || !patientPhone.trim()) {
      alert("Please provide patient name and phone number");
      return;
    }

    const newAppt: Appointment = {
      id: `A-${Math.floor(100 + Math.random() * 900)}`,
      date,
      time,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientEmail: patientEmail.trim() || undefined,
      patientAge: parseInt(patientAge, 10) || 30,
      patientGender,
      doctorName: selectedDoctor.name,
      doctorSlug: selectedDoctor.slug,
      visitType,
      consultationMode,
      meetLink: consultationMode.includes("Online") ? `https://meet.google.com/doc-${Date.now().toString().slice(-4)}` : undefined,
      status: "confirmed",
      paymentStatus,
      paymentMethod,
      fee: consultationMode.includes("Online") ? 800 : 650,
      notes: notes.trim() || undefined,
    };

    onBook(newAppt);
  }

  return (
    <div className="modal-backdrop" role="presentation" style={{ zIndex: 110 }}>
      <section
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Book new appointment"
        style={{ maxWidth: "620px", width: "95%" }}
      >
        <div className="modal-heading">
          <div>
            <span style={{ fontSize: "11.5px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
              Admin Desk
            </span>
            <h2 style={{ margin: "2px 0 0", fontSize: "20px" }}>Book Walk-In / Direct Appointment</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)" }}
          >
            <IconCross size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "20px 24px" }}>
          {/* Patient Details */}
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div className="field">
              <label>Patient Full Name *</label>
              <input
                className="input"
                placeholder="e.g. Rahul Sharma"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number *</label>
              <input
                className="input"
                placeholder="10-digit mobile"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div className="field">
              <label>Age</label>
              <input
                className="input"
                type="number"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Gender</label>
              <select
                className="select"
                value={patientGender}
                onChange={(e) => setPatientGender(e.target.value as any)}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="field">
              <label>Visit Type</label>
              <select
                className="select"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as any)}
              >
                <option value="First Visit">First Visit</option>
                <option value="Follow-up">Follow-up</option>
              </select>
            </div>
          </div>

          {/* Doctor Selection (Enabled according to plan) */}
          <div className="field" style={{ marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <label>Attending Doctor</label>
              {!canAccess("multiDoctor") && (
                <span style={{ fontSize: "11px", color: "var(--cta)", fontWeight: 700 }}>
                  Solo Plan: Primary Doctor
                </span>
              )}
            </div>
            {canAccess("multiDoctor") ? (
              <select
                className="select"
                value={doctorSlug}
                onChange={(e) => setDoctorSlug(e.target.value)}
              >
                {initialDoctors.map((doc) => (
                  <option key={doc.slug} value={doc.slug}>
                    {doc.name} — {doc.specialty}
                  </option>
                ))}
              </select>
            ) : (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "#F8F9FF",
                  border: "1px solid #D8DCFA",
                  fontSize: "13.5px",
                  color: "var(--primary-dark)",
                  fontWeight: 600,
                }}
              >
                🩺 {initialDoctors[0].name} ({initialDoctors[0].specialty})
              </div>
            )}
          </div>

          {/* Consultation Mode: In-Clinic vs Online Video (Google Meet) */}
          <div className="field" style={{ marginBottom: "14px" }}>
            <label>Consultation Mode</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: `1.5px solid ${consultationMode.includes("In-Clinic") ? "var(--primary)" : "#E2E5F8"}`,
                  background: consultationMode.includes("In-Clinic") ? "#EEF0FF" : "#ffffff",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <input
                  type="radio"
                  name="consultationMode"
                  checked={consultationMode.includes("In-Clinic")}
                  onChange={() => setConsultationMode("In-Clinic (Offline)")}
                />
                <IconBuilding size={16} />
                <span>In-Clinic Visit</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: `1.5px solid ${consultationMode.includes("Online") ? "var(--primary)" : "#E2E5F8"}`,
                  background: consultationMode.includes("Online") ? "#EEF0FF" : "#ffffff",
                  cursor: canAccess("onlineConsultation") ? "pointer" : "not-allowed",
                  opacity: canAccess("onlineConsultation") ? 1 : 0.6,
                  fontSize: "13px",
                  fontWeight: 600,
                }}
                title={!canAccess("onlineConsultation") ? "Available in Full Plan" : ""}
              >
                <input
                  type="radio"
                  name="consultationMode"
                  disabled={!canAccess("onlineConsultation")}
                  checked={consultationMode.includes("Online")}
                  onChange={() => setConsultationMode("Online Video (Google Meet)")}
                />
                <IconVideo size={16} />
                <span>Google Meet</span>
                {!canAccess("onlineConsultation") && (
                  <span style={{ fontSize: "10px", background: "var(--cta)", color: "#fff", padding: "1px 5px", borderRadius: "6px" }}>
                    FULL
                  </span>
                )}
              </label>
            </div>
          </div>

          {/* Date & Time Slot */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div className="field">
              <label>Appointment Date</label>
              <input
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Time Slot</label>
              <input
                className="input"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Payment & Billing */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "16px" }}>
            <div className="field">
              <label>Payment Method</label>
              <select
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
              >
                <option value="Cash">Cash at Clinic</option>
                <option value="UPI">UPI / QR Code</option>
                <option value="Card">Debit / Credit Card</option>
              </select>
            </div>
            <div className="field">
              <label>Payment Status</label>
              <select
                className="select"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as any)}
              >
                <option value="pending">Pending Settlement</option>
                <option value="paid">Paid & Settled (₹{consultationMode.includes("Online") ? 800 : 650})</option>
              </select>
            </div>
          </div>

          {/* Chief Complaint / Notes */}
          <div className="field" style={{ marginBottom: "20px" }}>
            <label>Chief Complaint / Symptoms</label>
            <textarea
              className="input"
              rows={2}
              style={{ height: "auto", padding: "10px" }}
              placeholder="Reason for visit or clinical symptoms..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Actions */}
          <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
            >
              Confirm Appointment
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
