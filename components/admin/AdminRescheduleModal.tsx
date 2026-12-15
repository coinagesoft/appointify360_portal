"use client";

import React, { useEffect, useState } from "react";
import { Appointment } from "./types";
import { IconBuilding, IconCalendar, IconCheck, IconClock, IconCross, IconVideo } from "./AdminIcons";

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
    meetLink?: string,
    notes?: string
  ) => void | Promise<void>;
}

const RESCHEDULE_REASONS = [
  "Patient requested date/time change",
  "Doctor unavailable",
  "Medical emergency",
  "Clinic or facility maintenance",
  "Waiting for lab results",
  "Other",
];

interface ScheduleSettings {
  slotDuration: number;
  bufferTime: number;
  weekly: { closed: boolean; sessions: { start: string; end: string }[] }[];
}

interface AvailabilityOverride {
  date: string;
  type: "full_day" | "specific_slots";
  blockedSlots?: string[];
  doctorSlug?: string;
}

function timeLabel(time: string) {
  const match = time.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return time;
  let hours = Number(match[1]);
  if (match[3]) {
    const suffix = match[3].toUpperCase();
    if (suffix === "PM" && hours < 12) hours += 12;
    if (suffix === "AM" && hours === 12) hours = 0;
  }
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${match[2]} ${suffix}`;
}

function slotTime(time: string) {
  const match = time.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return time;
  let hours = Number(match[1]);
  if (match[3]?.toUpperCase() === "PM" && hours < 12) hours += 12;
  if (match[3]?.toUpperCase() === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

function minutesOf(time: string) {
  const [hours, minutes] = slotTime(time).split(":").map(Number);
  return hours * 60 + minutes;
}

function slotsForSessions(settings: ScheduleSettings | null, date: string) {
  if (!settings || !date) return [];
  const weekday = new Date(`${date}T00:00:00`).getDay();
  const day = settings.weekly[weekday];
  if (!day || day.closed) return [];
  const duration = settings.slotDuration;
  const step = duration + settings.bufferTime;
  if (!duration || step <= 0) return [];

  return day.sessions.flatMap((session) => {
    const values: string[] = [];
    const start = minutesOf(session.start);
    const end = minutesOf(session.end);
    for (let minute = start; minute + duration <= end; minute += step) {
      values.push(`${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
    }
    return values;
  });
}

function prettyDate(value: string, options: Intl.DateTimeFormatOptions) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("en-IN", options).format(parsed);
}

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
  const [newTime, setNewTime] = useState(slotTime(appointment.time));
  const [reason, setReason] = useState(RESCHEDULE_REASONS[0]);
  const [otherReason, setOtherReason] = useState("");
  const [consultationMode, setConsultationMode] = useState(appointment.consultationMode);
  const [meetLink, setMeetLink] = useState(appointment.meetLink || "");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [scheduleSettings, setScheduleSettings] = useState<ScheduleSettings | null>(null);
  const [availabilityOverrides, setAvailabilityOverrides] = useState<AvailabilityOverride[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  const now = clinicDateTime();

  useEffect(() => {
    const controller = new AbortController();
    async function loadAvailability() {
      setAvailabilityLoading(true);
      setAvailabilityError("");
      const query = appointment.doctorSlug ? `?doctorSlug=${encodeURIComponent(appointment.doctorSlug)}` : "";
      try {
        const [settingsResponse, overridesResponse] = await Promise.all([
          fetch(`/api/clinic-settings${query}`, { cache: "no-store", signal: controller.signal }),
          fetch(`/api/availability${query}`, { cache: "no-store", signal: controller.signal }),
        ]);
        const [settingsResult, overridesResult]: [unknown, unknown] = await Promise.all([
          settingsResponse.json(),
          overridesResponse.json(),
        ]);
        if (!settingsResponse.ok || !overridesResponse.ok) {
          throw new Error("Could not load this doctor’s available slots.");
        }
        const settings = (settingsResult as { settings?: ScheduleSettings }).settings;
        const overrides = (overridesResult as { overrides?: AvailabilityOverride[] }).overrides;
        if (!settings || !Array.isArray(settings.weekly) || !Array.isArray(overrides)) {
          throw new Error("The doctor’s availability schedule is unavailable.");
        }
        setScheduleSettings(settings);
        setAvailabilityOverrides(overrides);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setAvailabilityError(loadError instanceof Error ? loadError.message : "Could not load available slots.");
      } finally {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      }
    }
    void loadAvailability();
    return () => controller.abort();
  }, [appointment.doctorSlug]);

  const overridesForDate = availabilityOverrides.filter((item) => item.date === newDate && (!item.doctorSlug || item.doctorSlug === appointment.doctorSlug));
  const availableSlots = slotsForSessions(scheduleSettings, newDate)
    .filter((slot) => !overridesForDate.some((override) => override.type === "full_day" || (override.blockedSlots || []).some((blocked) => slotTime(blocked) === slot)))
    .filter((slot) => newDate !== now.date || slot > now.time)
    .filter((slot) => !appointments.some((item) => item.id !== appointment.id && item.status !== "cancelled" && item.doctorSlug === appointment.doctorSlug && item.date === newDate && slotTime(item.time) === slot));
  const availableSlotSignature = availableSlots.join(",");

  useEffect(() => {
    if (newTime && !availableSlotSignature.split(",").includes(newTime)) setNewTime("");
  }, [availableSlotSignature, newTime]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const reasonText = reason === "Other" ? otherReason.trim() : reason;
    if (!newDate || !newTime || !reasonText || !availableSlots.includes(newTime)) {
      setError("Choose an available date, time slot, and rescheduling reason.");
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
      slotTime(item.time) === newTime
    );
    if (conflict) {
      setError(`This doctor already has an appointment at ${timeLabel(newTime)} on ${newDate}. Choose another slot.`);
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
        consultationMode === "Online Video (Google Meet)" ? meetLink.trim() : undefined,
        additionalNotes.trim() || undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-drawer-overlay" role="presentation">
      <section className="admin-drawer-panel admin-reschedule-panel" role="dialog" aria-modal="true" aria-label="Reschedule appointment">
        <header className="drawer-header">
          <div className="drawer-title-wrap">
            <span className="reschedule-title-icon" aria-hidden="true"><IconClock size={23} /></span>
            <div>
              <h3>Reschedule Appointment</h3>
              <p className="drawer-subtitle">Change consultation date, slot, or mode for <strong>{appointment.patientName}</strong>.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-drawer-close" aria-label="Close reschedule"><IconCross size={18} /></button>
        </header>

        <form onSubmit={handleSubmit} className="reschedule-form">
          <div className="reschedule-scroll">
            <section className="reschedule-current-card">
              <div className="rcc-header"><span className="rcc-tag">Current scheduled slot</span><span className="rcc-id">#{appointment.id.slice(-8)}</span></div>
              <div className="rcc-row"><strong>{appointment.patientName}</strong><span>{appointment.patientPhone}</span></div>
              <div className="rcc-row-highlight">
                <span className="rcc-date">{appointment.date}</span>
                <span className="rcc-time">{timeLabel(appointment.time)}</span>
                <span className="rcc-mode">{appointment.consultationMode.includes("Online") ? "Online Meet" : "In-Clinic"}</span>
              </div>
              {appointment.reason && <div className="rcc-reason"><em>Concern: {appointment.reason}</em></div>}
              <div className="reschedule-doctor">
                <span className="reschedule-doctor-avatar">{appointment.doctorName.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
                <span><strong>{appointment.doctorName}</strong><small>{appointment.location || "Attending doctor"}</small></span>
              </div>
            </section>

            <section className="reschedule-section">
              <h4>Target Consultation Mode</h4>
              <div className="reschedule-mode-grid">
                {([
                  ["In-Clinic (Offline)", "In-Clinic / Offline", "Clinic in-person visit", <IconBuilding size={22} />],
                  ["Online Video (Google Meet)", "Online Video (Meet)", "Google Meet video consultation", <IconVideo size={22} />],
                ] as const).map(([mode, title, description, icon]) => (
                  <label key={mode} className={`reschedule-mode-card${consultationMode === mode ? " selected" : ""}`}>
                    <input type="radio" name="reschedule-mode" value={mode} checked={consultationMode === mode} onChange={() => { setConsultationMode(mode); setError(""); }} />
                    <span className={`reschedule-mode-icon${mode.includes("Online") ? " online" : " offline"}`}>{icon}</span>
                    <span className="reschedule-mode-copy"><strong>{title}</strong>{consultationMode === mode && <em><IconCheck size={12} /> Selected</em>}<small>{description}</small></span>
                  </label>
                ))}
              </div>
              {consultationMode === "Online Video (Google Meet)" && (
                <label className="reschedule-field"><span>Google Meet link *</span><input className="input" type="url" value={meetLink} onChange={(event) => setMeetLink(event.target.value)} placeholder="https://meet.google.com/..." required /></label>
              )}
            </section>

            <section className="reschedule-section">
              <h4>Select New Date <b>*</b></h4>
              <label className="reschedule-field"><span>Target Date</span></label>
              <div className="reschedule-date-card">
                <span className="reschedule-date-icon"><IconCalendar size={22} /></span>
                <div className="reschedule-date-copy"><strong>{prettyDate(newDate, { day: "numeric", month: "short", year: "numeric" })}</strong><small>{prettyDate(newDate, { weekday: "long" })} · Target consultation date</small></div>
                <label className="reschedule-date-change">Change Date <input type="date" value={newDate} min={now.date} onChange={(event) => {
                  const nextDate = event.target.value;
                  setNewDate(nextDate);
                  const selectedSlotBooked = appointments.some((item) => item.id !== appointment.id && item.status !== "cancelled" && item.doctorSlug === appointment.doctorSlug && item.date === nextDate && slotTime(item.time) === newTime);
                  if (selectedSlotBooked || (nextDate === now.date && newTime && newTime <= now.time)) setNewTime("");
                  setError("");
                }} aria-label="Change appointment date" /></label>
                <IconCalendar size={17} />
              </div>
            </section>

            <section className="reschedule-section">
              <h4>Select New Time Slot <b>*</b></h4>
              {availabilityLoading ? <p className="reschedule-slot-message">Loading the doctor’s schedule…</p> : availabilityError ? <p className="reschedule-slot-message is-error" role="alert">{availabilityError}</p> : availableSlots.length ? (
                <div className="reschedule-slot-grid">
                  {availableSlots.map((slot) => <button key={slot} type="button" className={`reschedule-slot${newTime === slot ? " selected" : ""}`} onClick={() => { setNewTime(slot); setError(""); }}>
                    {timeLabel(slot)}
                  </button>)}
                </div>
              ) : <p className="reschedule-slot-message">No available slots for this date. Choose another date.</p>}
            </section>

            <section className="reschedule-section reschedule-notes-section">
              <label className="reschedule-field"><span>Reason for Rescheduling</span><select className="select" value={reason} onChange={(event) => { setReason(event.target.value); setError(""); }}>
                {RESCHEDULE_REASONS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select></label>
              {reason === "Other" && <label className="reschedule-field"><span>Reason details *</span><textarea className="input" rows={2} maxLength={240} value={otherReason} onChange={(event) => setOtherReason(event.target.value)} required /></label>}
              <label className="reschedule-field"><span>Additional Notes / Patient Remarks (Optional)</span><input className="input" value={additionalNotes} onChange={(event) => setAdditionalNotes(event.target.value)} maxLength={500} placeholder="e.g. Patient requested morning shift due to medical checkup" /></label>
            </section>

            {error && <p role="alert" className="admin-alert alert-error">{error}</p>}
          </div>

          <footer className="reschedule-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !newDate || !availableSlots.includes(newTime)}>
              <IconCheck size={17} /> {saving ? "Saving…" : availableSlots.includes(newTime) ? `Confirm Reschedule to ${newDate} (${timeLabel(newTime)})` : "Select an available time slot"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
