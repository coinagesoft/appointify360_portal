"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import { IconCross, IconVideo, IconBuilding } from "./AdminIcons";

interface AdminBookAppointmentModalProps {
  initialDate?: string;
  doctors: { name: string; slug: string }[];
  onClose: () => void;
  onBook: (appointment: Appointment) => void;
}

export default function AdminBookAppointmentModal({
  initialDate,
  doctors,
  onClose,
  onBook,
}: AdminBookAppointmentModalProps) {
  const { canAccess } = useEntitlements();

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState<"Male" | "Female" | "Other" | "Not recorded">("Not recorded");
  const [doctorSlug, setDoctorSlug] = useState(doctors[0]?.slug || "");
  const [visitType, setVisitType] = useState<"First Visit" | "Follow-up">("First Visit");
  const [consultationMode, setConsultationMode] = useState<"In-Clinic (Offline)" | "Online Video (Google Meet)">("In-Clinic (Offline)");
  const [date, setDate] = useState(initialDate || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [time, setTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "UPI" | "Card" | "Pending">("Pending");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "pending">("pending");
  const [fee, setFee] = useState("");
  const [meetLink, setMeetLink] = useState("");
  const [notes, setNotes] = useState("");

  const selectedDoctor = doctors.find((doctor) => doctor.slug === doctorSlug);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim() || !patientPhone.trim() || !patientEmail.trim() || !fee.trim() || !selectedDoctor) {
      alert("Please provide patient name, phone, email, fee, and an attending doctor.");
      return;
    }
    if (consultationMode.includes("Online") && !meetLink.trim()) {
      alert("Enter the scheduled Google Meet link before confirming an online appointment.");
      return;
    }

    const newAppt: Appointment = {
      id: "",
      date,
      time,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientEmail: patientEmail.trim(),
      patientAge: patientAge.trim() ? parseInt(patientAge, 10) : 0,
      patientGender,
      doctorName: selectedDoctor.name,
      doctorSlug: selectedDoctor.slug,
      visitType,
      consultationMode,
      meetLink: consultationMode.includes("Online") ? meetLink.trim() : undefined,
      status: "confirmed",
      paymentStatus,
      paymentMethod: paymentStatus === "pending" ? "Pending" : paymentMethod,
      fee: Number(fee),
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
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1.2fr", gap: "14px", marginBottom: "14px" }}>
            <div className="field">
              <label>Patient Full Name *</label>
              <input
                className="input"
                placeholder="Enter patient name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number *</label>
              <input
                className="input"
                type="tel"
                placeholder="Enter phone number"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Email *</label>
              <input
                className="input"
                type="email"
                placeholder="Enter patient email"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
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
                min="0"
                placeholder="Not recorded"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Gender</label>
              <select
                className="select"
                value={patientGender}
                onChange={(e) => setPatientGender(e.target.value as "Male" | "Female" | "Other" | "Not recorded")}
              >
                <option value="Not recorded">Not recorded</option>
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
                onChange={(e) => setVisitType(e.target.value as "First Visit" | "Follow-up")}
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
            {canAccess("multiDoctor") && doctors.length > 1 ? (
              <select
                className="select"
                value={doctorSlug}
                onChange={(e) => setDoctorSlug(e.target.value)}
              >
                {doctors.map((doc) => (
                  <option key={doc.slug} value={doc.slug}>
                    {doc.name}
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
                {selectedDoctor ? `🩺 ${selectedDoctor.name}` : "No active doctor is configured."}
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

          {consultationMode.includes("Online") && (
            <div className="field" style={{ marginBottom: "14px" }}>
              <label>Scheduled Google Meet Link *</label>
              <input
                className="input"
                type="url"
                placeholder="Paste the actual meeting link"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                required
              />
            </div>
          )}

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
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px", marginBottom: "16px" }}>
            <div className="field">
              <label>Payment Method</label>
              <select
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as "Cash" | "UPI" | "Card" | "Pending")}
              >
                <option value="Pending">Not recorded</option>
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
                onChange={(e) => {
                  const status = e.target.value as "paid" | "pending";
                  setPaymentStatus(status);
                  if (status === "pending") setPaymentMethod("Pending");
                  else if (paymentMethod === "Pending") setPaymentMethod("Cash");
                }}
              >
                <option value="pending">Pending Settlement</option>
                <option value="paid">Paid & Settled (₹{fee || "0"})</option>
              </select>
            </div>
            <div className="field">
              <label>Consultation Fee (₹) *</label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                required
              />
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
              disabled={!selectedDoctor}
            >
              Confirm Appointment
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
