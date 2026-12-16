"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Appointment } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import { IconCross, IconVideo, IconBuilding, IconCalendar, IconCheck } from "./AdminIcons";

export interface SlotOption {
  /** 24-hour "HH:mm" value saved on the appointment */
  time: string;
  /** Optional display text, defaults to 12-hour format */
  label?: string;
  /** true for slots that are already booked or blocked */
  disabled?: boolean;
}

interface ScheduleSettings {
  slotDuration: number;
  bufferTime: number;
  weekly: { closed: boolean; sessions: { start: string; end: string }[] }[];
}

interface AvailabilityOverride {
  date: string;
  type: "full_day" | "specific_slots";
  blockedSlots: string[];
  doctorSlug?: string;
}

interface AdminBookAppointmentModalProps {
  initialDate?: string;
  doctors: { name: string; slug: string }[];
  appointments: Appointment[];
  fallbackDoctor?: { name: string; slug?: string };
  onClose: () => void;
  onBook: (appointment: Appointment) => void;
}

function formatSlot(t: string) {
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return t;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function slotTime(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return value;
  let hours = Number(match[1]);
  if (match[3]?.toUpperCase() === "PM" && hours < 12) hours += 12;
  if (match[3]?.toUpperCase() === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

function clinicDateTime() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}

function slotsForDate(settings: ScheduleSettings | null, date: string) {
  if (!settings || !date) return [];
  const weekday = new Date(`${date}T00:00:00`).getDay();
  const day = settings.weekly[weekday];
  if (!day || day.closed) return [];
  const duration = Number(settings.slotDuration);
  const step = duration + Number(settings.bufferTime || 0);
  if (duration <= 0 || step <= 0) return [];
  return day.sessions.flatMap((session) => {
    const [startHour, startMinute] = slotTime(session.start).split(":").map(Number);
    const [endHour, endMinute] = slotTime(session.end).split(":").map(Number);
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    const slots: string[] = [];
    for (let minute = start; minute + duration <= end; minute += step) {
      slots.push(`${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
    }
    return slots;
  });
}

export default function AdminBookAppointmentModal({
  initialDate,
  doctors,
  appointments,
  fallbackDoctor,
  onClose,
  onBook,
}: AdminBookAppointmentModalProps) {
  const { hasFeature, activeClient } = useEntitlements();

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState<"Male" | "Female" | "Other" | "Not recorded">("Not recorded");
  const [reason, setReason] = useState("");
  const [doctorSlug, setDoctorSlug] = useState(doctors[0]?.slug || fallbackDoctor?.slug || "");
  const [visitType, setVisitType] = useState<"First Visit" | "Follow-up">("First Visit");
  const [consultationMode, setConsultationMode] = useState<"In-Clinic (Offline)" | "Online Video (Google Meet)">("In-Clinic (Offline)");
  const [date, setDate] = useState(initialDate || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [time, setTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "UPI" | "Card" | "Pending">("Pending");
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "pending">("pending");
  const [fee, setFee] = useState("");
  const [meetLink, setMeetLink] = useState("");
  const [notes, setNotes] = useState("");
  const [scheduleSettings, setScheduleSettings] = useState<ScheduleSettings | null>(null);
  const [availabilityOverrides, setAvailabilityOverrides] = useState<AvailabilityOverride[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  useEffect(() => {
    if (!fee && typeof activeClient?.portalConfig?.defaultFee === "number") {
      setFee(String(activeClient.portalConfig.defaultFee));
    }
  }, [activeClient?.portalConfig?.defaultFee, fee]);

  const selectedDoctor = doctors.find((doctor) => doctor.slug === doctorSlug) ||
    (doctors.length === 0 && fallbackDoctor?.name
      ? { name: fallbackDoctor.name, slug: fallbackDoctor.slug || "" }
      : undefined);
  const isOnline = hasFeature("online_consultation") && consultationMode.includes("Online");
  const showPayments = hasFeature("payments_billing");

  useEffect(() => {
    const controller = new AbortController();
    async function loadAvailability() {
      setAvailabilityLoading(true);
      setAvailabilityError("");
      setScheduleSettings(null);
      setAvailabilityOverrides([]);
      const query = doctorSlug ? `?doctorSlug=${encodeURIComponent(doctorSlug)}` : "";
      try {
        const [settingsResponse, overridesResponse] = await Promise.all([
          fetch(`/api/clinic-settings${query}`, { cache: "no-store", signal: controller.signal }),
          fetch(`/api/availability${query}`, { cache: "no-store", signal: controller.signal }),
        ]);
        const [settingsResult, overridesResult] = await Promise.all([
          settingsResponse.json(), overridesResponse.json(),
        ]);
        if (!settingsResponse.ok || !overridesResponse.ok) {
          throw new Error("Could not load available appointment slots.");
        }
        const settings = (settingsResult as { settings?: ScheduleSettings }).settings;
        const overrides = (overridesResult as { overrides?: AvailabilityOverride[] }).overrides;
        if (!settings || !Array.isArray(settings.weekly) || !Array.isArray(overrides)) {
          throw new Error("The doctor’s availability schedule is unavailable.");
        }
        setScheduleSettings(settings);
        setAvailabilityOverrides(overrides);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setAvailabilityError(error instanceof Error ? error.message : "Could not load available slots.");
      } finally {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      }
    }
    void loadAvailability();
    return () => controller.abort();
  }, [doctorSlug]);

  const now = clinicDateTime();
  const slots = useMemo<SlotOption[]>(() => {
    const blocked = availabilityOverrides.filter((item) => item.date === date && (!item.doctorSlug || item.doctorSlug === doctorSlug));
    return slotsForDate(scheduleSettings, date)
      .filter((slot) => !blocked.some((item) => item.type === "full_day" || item.blockedSlots.some((time) => slotTime(time) === slot)))
      .filter((slot) => date !== now.date || slot > now.time)
      .filter((slot) => !appointments.some((item) => item.status !== "cancelled" && item.doctorSlug === doctorSlug && item.date === date && slotTime(item.time) === slot))
      .map((time) => ({ time }));
  }, [appointments, availabilityOverrides, date, doctorSlug, now.date, now.time, scheduleSettings]);

  // Clear the chosen time if it is no longer available after changing doctor or date
  useEffect(() => {
    if (time && !slots.some((s) => s.time === time && !s.disabled)) setTime("");
  }, [slots, time]);

  // Close with Escape and lock page scroll while the panel is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim() || !patientPhone.trim() || !patientEmail.trim() || !reason.trim() || !selectedDoctor || (showPayments && !fee.trim())) {
      alert(
        showPayments
          ? "Please provide patient name, phone, email, health concern, fee, and an attending doctor."
          : "Please provide patient name, phone, email, health concern, and an attending doctor."
      );
      return;
    }
    if (!time) {
      alert("Please select a time slot.");
      return;
    }
    if (isOnline && !meetLink.trim()) {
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
      meetLink: isOnline ? meetLink.trim() : undefined,
      status: "confirmed",
      paymentStatus: showPayments ? paymentStatus : "pending",
      paymentMethod: !showPayments || paymentStatus === "pending" ? "Pending" : paymentMethod,
      fee: showPayments ? Number(fee) : 0,
      notes: notes.trim() || undefined,
    };

    onBook(newAppt);
  }

  return (
    <div className="bk-backdrop" role="presentation">
      <form
        className="bk-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bk-title"
        onSubmit={handleSubmit}
      >
        <header className="bk-head">
          <span className="bk-head-icon"><IconCalendar size={20} /></span>
          <div className="bk-head-copy">
            <h2 id="bk-title">New appointment</h2>
            <p>Book an in-clinic visit or an online consultation.</p>
          </div>
          <button type="button" className="bk-close" onClick={onClose} aria-label="Close appointment form">
            <IconCross size={18} />
          </button>
        </header>

        <div className="bk-body">
          {/* Mode toggle */}
          <div className="bk-seg" role="radiogroup" aria-label="Consultation mode">
            <button
              type="button"
              role="radio"
              aria-checked={!isOnline}
              className={`bk-seg-btn ${!isOnline ? "is-active" : ""}`}
              onClick={() => setConsultationMode("In-Clinic (Offline)")}
            >
              <IconBuilding size={15} />
              <span>In-clinic</span>
            </button>
            {hasFeature("online_consultation") && (
              <button
                type="button"
                role="radio"
                aria-checked={isOnline}
                className={`bk-seg-btn ${isOnline ? "is-active" : ""}`}
                onClick={() => setConsultationMode("Online Video (Google Meet)")}
              >
                <IconVideo size={15} />
                <span>Online video</span>
              </button>
            )}
          </div>

          {/* Patient */}
          <section>
            <h3 className="bk-title">Patient</h3>
            <div className="bk-grid">
              <label className="bk-field c6">
                <span>Full name <b>*</b></span>
                <input className="bk-input" placeholder="Rahul Sharma" value={patientName} onChange={(e) => setPatientName(e.target.value)} required />
              </label>
              <label className="bk-field c6">
                <span>Phone <b>*</b></span>
                <input className="bk-input" type="tel" placeholder="10-digit mobile number" value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} required />
              </label>
              <label className="bk-field c6">
                <span>Email <b>*</b></span>
                <input className="bk-input" type="email" placeholder="patient@example.com" value={patientEmail} onChange={(e) => setPatientEmail(e.target.value)} required />
              </label>
              <label className="bk-field c3">
                <span>Age</span>
                <input className="bk-input" type="number" min="0" placeholder="30" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} />
              </label>
              <label className="bk-field c3">
                <span>Gender</span>
                <select className="bk-input" value={patientGender} onChange={(e) => setPatientGender(e.target.value as typeof patientGender)}>
                  <option value="Not recorded">Not recorded</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>
          </section>

          {/* Appointment */}
          <section>
            <h3 className="bk-title">Appointment</h3>
            <div className="bk-grid">
              <div className="bk-field c6">
                <span>Attending doctor <b>*</b></span>
                {hasFeature("multi_doctor") && doctors.length > 1 ? (
                  <select className="bk-input" value={doctorSlug} onChange={(e) => setDoctorSlug(e.target.value)}>
                    {doctors.map((doc) => (
                      <option key={doc.slug} value={doc.slug}>{doc.name}</option>
                    ))}
                  </select>
                ) : (
                  <div className={`bk-static ${selectedDoctor ? "" : "is-warn"}`}>
                    {selectedDoctor ? selectedDoctor.name : "No active doctor is configured"}
                  </div>
                )}
              </div>
              <label className="bk-field c6">
                <span>Date <b>*</b></span>
                <input className="bk-input" type="date" min={now.date} value={date} onChange={(e) => setDate(e.target.value)} required />
              </label>
              <div className="bk-field c12">
                <span>Time slot <b>*</b></span>
                {availabilityLoading ? (
                  <div className="bk-slots-empty" role="status">Loading available slots…</div>
                ) : availabilityError ? (
                  <div className="bk-slots-empty" role="alert">{availabilityError}</div>
                ) : slots.length === 0 ? (
                  <div className="bk-slots-empty">No slots available for this doctor on this date. Try another date.</div>
                ) : (
                  <div className="bk-slots" role="radiogroup" aria-label="Available time slots">
                    {slots.map((slot) => (
                      <button
                        key={slot.time}
                        type="button"
                        role="radio"
                        aria-checked={time === slot.time}
                        disabled={slot.disabled}
                        className={`bk-slot ${time === slot.time ? "is-selected" : ""}`}
                        title={slot.disabled ? "Already booked" : undefined}
                        onClick={() => setTime(slot.time)}
                      >
                        {slot.label || formatSlot(slot.time)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="bk-field c8">
                <span>Health concern <b>*</b></span>
                <input className="bk-input" placeholder="e.g. General consultation" value={reason} onChange={(e) => setReason(e.target.value)} required />
              </label>
              <label className="bk-field c4">
                <span>Visit type</span>
                <select className="bk-input" value={visitType} onChange={(e) => setVisitType(e.target.value as "First Visit" | "Follow-up")}>
                  <option value="First Visit">First visit</option>
                  <option value="Follow-up">Follow-up</option>
                </select>
              </label>

              {isOnline && (
                <label className="bk-field c12">
                  <span>Google Meet link <b>*</b></span>
                  <input className="bk-input" type="url" placeholder="Paste the meeting link" value={meetLink} onChange={(e) => setMeetLink(e.target.value)} required />
                </label>
              )}
            </div>
          </section>

          {/* Payment */}
          {showPayments && (
            <section>
              <h3 className="bk-title">Payment</h3>
              <div className="bk-grid">
                <label className="bk-field c4">
                  <span>Fee (₹) <b>*</b></span>
                  <input className="bk-input" type="number" min="0" step="0.01" placeholder="0" value={fee} onChange={(e) => setFee(e.target.value)} required />
                </label>
                <label className="bk-field c4">
                  <span>Status</span>
                  <select
                    className="bk-input"
                    value={paymentStatus}
                    onChange={(e) => {
                      const next = e.target.value as "paid" | "pending";
                      setPaymentStatus(next);
                      if (next === "pending") setPaymentMethod("Pending");
                      else if (paymentMethod === "Pending") setPaymentMethod("Cash");
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
                <label className="bk-field c4">
                  <span>Method</span>
                  <select
                    className="bk-input"
                    value={paymentStatus === "pending" ? "Pending" : paymentMethod}
                    disabled={paymentStatus === "pending"}
                    onChange={(e) => setPaymentMethod(e.target.value as "Cash" | "UPI" | "Card" | "Pending")}
                  >
                    <option value="Pending">Not recorded</option>
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="Card">Card</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {/* Notes */}
          <label className="bk-field">
            <span>Notes <em>optional</em></span>
            <textarea
              className="bk-input bk-textarea"
              rows={2}
              placeholder="Front desk notes or clinical remarks"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>

        <footer className="bk-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="submit"
            className="btn btn-primary bk-submit"
            disabled={!selectedDoctor || availabilityLoading || Boolean(availabilityError) || !slots.some((slot) => slot.time === time)}
          >
            <IconCheck size={16} /> Schedule &amp; confirm
          </button>
        </footer>
      </form>
    </div>
  );
}
