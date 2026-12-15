"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import { IconCross, IconVideo, IconBuilding, IconCalendar, IconCheck } from "./AdminIcons";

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
  const { hasFeature } = useEntitlements();

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState<"Male" | "Female" | "Other" | "Not recorded">("Not recorded");
  const [reason, setReason] = useState("");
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
    if (!patientName.trim() || !patientPhone.trim() || !patientEmail.trim() || !reason.trim() || !selectedDoctor || (hasFeature("payments_billing") && !fee.trim())) {
      alert(hasFeature("payments_billing")
          ? "Please provide patient name, phone, email, health concern, fee, and an attending doctor."
        : "Please provide patient name, phone, email, health concern, and an attending doctor.");
      return;
    }
    if (hasFeature("online_consultation") && consultationMode.includes("Online") && !meetLink.trim()) {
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
      reason: reason.trim(),
      consultationMode: hasFeature("online_consultation") ? consultationMode : "In-Clinic (Offline)",
      meetLink: hasFeature("online_consultation") && consultationMode.includes("Online") ? meetLink.trim() : undefined,
      status: "confirmed",
      paymentStatus: hasFeature("payments_billing") ? paymentStatus : "pending",
      paymentMethod: !hasFeature("payments_billing") || paymentStatus === "pending" ? "Pending" : paymentMethod,
      fee: hasFeature("payments_billing") ? Number(fee) : 0,
      notes: notes.trim() || undefined,
    };

    onBook(newAppt);
  }

  return (
    <div className="modal-backdrop" role="presentation" style={{ zIndex: 110 }}>
      <section
        className="modal-card admin-booking-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Book new appointment"
        style={{ maxWidth: "620px", width: "95%" }}
      >
        <header className="admin-booking-header">
          <span className="admin-booking-icon"><IconCalendar size={23} /></span>
          <div className="admin-booking-heading">
            <h2>Schedule New Appointment</h2>
            <p>Book an in-clinic visit or online consultation for a patient.</p>
          </div>
          <button type="button" className="admin-booking-close" onClick={onClose} aria-label="Close appointment form">
            <IconCross size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="admin-booking-form">
          <div className="admin-booking-content">
            <section className="admin-booking-section">
              <h3 className="admin-booking-section-title">Select consultation mode</h3>
              <div className={`admin-booking-mode-grid ${hasFeature("online_consultation") ? "has-online" : ""}`}>
                <label className={`admin-booking-mode ${consultationMode.includes("In-Clinic") ? "selected" : ""}`}>
                  <input
                    className="admin-booking-mode-radio"
                    type="radio"
                    name="consultationMode"
                    checked={consultationMode.includes("In-Clinic")}
                    onChange={() => setConsultationMode("In-Clinic (Offline)")}
                  />
                  <span className="admin-booking-mode-icon"><IconBuilding size={21} /></span>
                  <span className="admin-booking-mode-copy">
                    <strong>In-Clinic / Offline</strong>
                    <small>Walk-in visit at the clinic</small>
                    {consultationMode.includes("In-Clinic") && <em><IconCheck size={12} /> Selected</em>}
                  </span>
                </label>
                {hasFeature("online_consultation") && (
                  <label className={`admin-booking-mode ${consultationMode.includes("Online") ? "selected" : ""}`}>
                    <input
                      className="admin-booking-mode-radio"
                      type="radio"
                      name="consultationMode"
                      checked={consultationMode.includes("Online")}
                      onChange={() => setConsultationMode("Online Video (Google Meet)")}
                    />
                    <span className="admin-booking-mode-icon"><IconVideo size={21} /></span>
                    <span className="admin-booking-mode-copy">
                      <strong>Online Video</strong>
                      <small>Google Meet consultation</small>
                      {consultationMode.includes("Online") && <em><IconCheck size={12} /> Selected</em>}
                    </span>
                  </label>
                )}
              </div>
            </section>

            <section className="admin-booking-section">
              <h3 className="admin-booking-section-title">Patient details</h3>
              <div className="admin-booking-field-grid">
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
                type="tel"
                placeholder="10-digit mobile number"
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
                placeholder="patient@example.com"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Age</label>
              <input
                className="input"
                type="number"
                min="0"
                placeholder="e.g. 30"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
              />
            </div>
              </div>
            </section>

            <section className="admin-booking-section">
              <h3 className="admin-booking-section-title">Appointment details</h3>
              <div className="field">
                <label>Attending Doctor *</label>
            {hasFeature("multi_doctor") && doctors.length > 1 ? (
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
                  borderRadius: "8px",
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
              <div className="admin-booking-field-grid">
                <div className="field">
                  <label>Health concern *</label>
                  <input className="input" placeholder="e.g. General consultation" value={reason} onChange={(e) => setReason(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Visit type</label>
                  <select className="select" value={visitType} onChange={(e) => setVisitType(e.target.value as "First Visit" | "Follow-up")}>
                    <option value="First Visit">First Visit</option>
                    <option value="Follow-up">Follow-up</option>
                  </select>
                </div>
              </div>

          {hasFeature("online_consultation") && consultationMode.includes("Online") && (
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

              <div className="admin-booking-field-grid">
            <div className="field">
              <label>Appointment date *</label>
              <input
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Time slot *</label>
              <input
                className="input"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
              </div>
            </section>

          {/* Payment & Billing */}
          {hasFeature("payments_billing") && (
            <section className="admin-booking-section admin-booking-payment">
              <h3 className="admin-booking-section-title">Payment &amp; billing</h3>
              <div className="admin-booking-field-grid three-columns">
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
            </section>
          )}

            <div className="field">
            <label>Front desk notes / clinical remarks (optional)</label>
            <textarea
              className="input"
              rows={2}
              style={{ height: "auto", padding: "10px" }}
              placeholder="Add any notes for the care team"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            </div>
          </div>

          <footer className="admin-booking-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary admin-booking-submit" disabled={!selectedDoctor}>
              <IconCheck size={17} /> Schedule &amp; Confirm
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
