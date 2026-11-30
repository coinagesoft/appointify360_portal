"use client";

import React, { useState } from "react";
import { Appointment } from "./types";
import { IconCross, IconClock, IconCalendar } from "./AdminIcons";

interface AdminRescheduleModalProps {
  appointment: Appointment;
  onClose: () => void;
  onConfirm: (appointmentId: string, newDate: string, newTime: string, reason: string) => void;
}

export default function AdminRescheduleModal({
  appointment,
  onClose,
  onConfirm,
}: AdminRescheduleModalProps) {
  const [newDate, setNewDate] = useState(appointment.date);
  const [newTime, setNewTime] = useState(appointment.time);
  const [reason, setReason] = useState("Patient requested time change");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onConfirm(appointment.id, newDate, newTime, reason);
  }

  return (
    <div className="modal-backdrop" role="presentation" style={{ zIndex: 110 }}>
      <section
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Reschedule appointment"
        style={{ maxWidth: "480px", width: "95%" }}
      >
        <div className="modal-heading">
          <div>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
              Appointment Queue
            </span>
            <h2 style={{ margin: "2px 0 0", fontSize: "19px" }}>Reschedule Appointment</h2>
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
          {/* Current Info Card */}
          <div
            style={{
              padding: "14px",
              borderRadius: "12px",
              background: "#F8F9FF",
              border: "1px solid #D8DCFA",
              marginBottom: "18px",
            }}
          >
            <strong style={{ fontSize: "15px", color: "var(--primary-dark)" }}>
              {appointment.patientName}
            </strong>
            <div style={{ fontSize: "12.5px", color: "var(--muted)", marginTop: "4px" }}>
              Attending: <strong>{appointment.doctorName}</strong>
            </div>
            <div style={{ fontSize: "12px", color: "#65698A", marginTop: "2px" }}>
              Currently: {appointment.date} at {appointment.time} ({appointment.consultationMode})
            </div>
          </div>

          <div className="field" style={{ marginBottom: "14px" }}>
            <label>New Appointment Date</label>
            <input
              className="input"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
            />
          </div>

          <div className="field" style={{ marginBottom: "14px" }}>
            <label>New Time Slot</label>
            <input
              className="input"
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              required
            />
          </div>

          <div className="field" style={{ marginBottom: "20px" }}>
            <label>Reason for Rescheduling</label>
            <select
              className="select"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              <option value="Patient requested time change">Patient requested time change</option>
              <option value="Doctor emergency / delay">Doctor emergency / surgical delay</option>
              <option value="Clinic power / facility maintenance">Clinic power / facility maintenance</option>
              <option value="Lab results awaiting confirmation">Lab results awaiting confirmation</option>
            </select>
          </div>

          <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
            >
              Confirm Reschedule
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
