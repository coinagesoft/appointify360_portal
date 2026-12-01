"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { IconCalendar, IconClock, IconCross } from "./AdminIcons";

interface AdminRescheduleModalProps {
  appointment: Appointment;
  appointments?: Appointment[];
  onClose: () => void;
  onConfirm: (
    appointmentId: string,
    newDate: string,
    newTime: string,
    reason: string,
    consultationMode: Appointment["consultationMode"],
    meetLink?: string
  ) => void | Promise<void>;
}

const RESCHEDULE_REASONS = [
  "Patient requested time change",
  "Doctor unavailable",
  "Medical emergency",
  "Clinic or facility maintenance",
  "Waiting for lab results",
  "Other",
];

function clinicDateTime() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

export default function AdminRescheduleModal({
  appointment,
  appointments = [],
  onClose,
  onConfirm,
}: AdminRescheduleModalProps) {
  const [newDate, setNewDate] = useState(appointment.date);
  const [newTime, setNewTime] = useState(appointment.time);
  const [reason, setReason] = useState(RESCHEDULE_REASONS[0]);
  const [otherReason, setOtherReason] = useState("");
  const [consultationMode, setConsultationMode] = useState(appointment.consultationMode);
  const [meetLink, setMeetLink] = useState(appointment.meetLink || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const now = clinicDateTime();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const reasonText = reason === "Other" ? otherReason.trim() : reason;
    if (!newDate || !newTime || !reasonText) {
      setError("Choose a date, time, and rescheduling reason.");
      return;
    }
    if (newDate < now.date || (newDate === now.date && newTime <= now.time)) {
      setError("Choose a future date and time.");
      return;
    }
    const conflict = appointments.find((item) =>
      item.id !== appointment.id &&
      item.status !== "cancelled" &&
      item.doctorSlug === appointment.doctorSlug &&
      item.date === newDate &&
      item.time === newTime
    );
    if (conflict) {
      setError(`This doctor already has an appointment at ${newTime} on ${newDate}. Choose another slot.`);
      return;
    }
    if (
      consultationMode === "Online Video (Google Meet)" &&
      !/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:[/?#]|$)/i.test(meetLink.trim())
    ) {
      setError("Enter a valid Google Meet link for an online appointment.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      await onConfirm(
        appointment.id,
        newDate,
        newTime,
        reasonText,
        consultationMode,
        consultationMode === "Online Video (Google Meet)" ? meetLink.trim() : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-drawer-overlay" role="presentation">
      <section
        className="admin-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Reschedule appointment"
      >
        <header className="drawer-header">
          <div className="drawer-title-wrap">
            <span className="drawer-icon-badge" aria-hidden="true">
              <IconCalendar size={21} />
            </span>
            <div>
              <h3>Reschedule Appointment</h3>
              <p className="drawer-subtitle">Update the appointment date and time</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-drawer-close" aria-label="Close reschedule">
            <IconCross size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} style={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0 }}>
          <div className="drawer-scroll-body">
            <div style={{ padding: "14px", borderRadius: "12px", background: "#F8F9FF", border: "1px solid #D8DCFA" }}>
              <strong style={{ fontSize: "15px", color: "var(--primary-dark)" }}>{appointment.patientName}</strong>
              <div style={{ fontSize: "12.5px", color: "var(--muted)", marginTop: "5px" }}>
                Attending: <strong>{appointment.doctorName}</strong>
              </div>
              <div style={{ fontSize: "12px", color: "#65698A", marginTop: "3px" }}>
                Current: {appointment.date} at {appointment.time} · {appointment.consultationMode}
              </div>
            </div>

            <div className="field">
              <label htmlFor="reschedule-date"><IconCalendar size={14} /> New appointment date</label>
              <input
                id="reschedule-date"
                className="input"
                type="date"
                value={newDate}
                min={now.date}
                onChange={(event) => {
                  setNewDate(event.target.value);
                  setError("");
                }}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reschedule-time"><IconClock size={14} /> New appointment time</label>
              <input
                id="reschedule-time"
                className="input"
                type="time"
                value={newTime}
                onChange={(event) => {
                  setNewTime(event.target.value);
                  setError("");
                }}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reschedule-reason">Reason for rescheduling</label>
              <select
                id="reschedule-reason"
                className="select"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setError("");
                }}
              >
                {RESCHEDULE_REASONS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <div className="field">
              <label htmlFor="reschedule-mode">Consultation mode</label>
              <select
                id="reschedule-mode"
                className="select"
                value={consultationMode}
                onChange={(event) => {
                  setConsultationMode(
                    event.target.value === "Online Video (Google Meet)"
                      ? "Online Video (Google Meet)"
                      : "In-Clinic (Offline)"
                  );
                  setError("");
                }}
              >
                <option value="In-Clinic (Offline)">In-clinic</option>
                <option value="Online Video (Google Meet)">Online video</option>
              </select>
            </div>

            {consultationMode === "Online Video (Google Meet)" && (
              <div className="field">
                <label htmlFor="reschedule-meet-link">Google Meet link</label>
                <input
                  id="reschedule-meet-link"
                  className="input"
                  type="url"
                  value={meetLink}
                  onChange={(event) => setMeetLink(event.target.value)}
                  placeholder="https://meet.google.com/..."
                  required
                />
              </div>
            )}

            {reason === "Other" && (
              <div className="field">
                <label htmlFor="reschedule-other-reason">Reason details</label>
                <textarea
                  id="reschedule-other-reason"
                  className="input"
                  rows={3}
                  maxLength={240}
                  style={{ height: "auto" }}
                  value={otherReason}
                  onChange={(event) => setOtherReason(event.target.value)}
                  required
                />
              </div>
            )}

            {error && <p role="alert" className="admin-alert alert-error">{error}</p>}
          </div>

          <div className="drawer-footer-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
              disabled={saving}
            >
              {saving ? "Saving…" : "Confirm Reschedule"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
