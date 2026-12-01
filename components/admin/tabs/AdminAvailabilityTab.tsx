"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEntitlements } from "@/lib/entitlements-context";
import SlotSettingsCard, {
  ClinicTimings,
  formatSlotLabel,
} from "../SlotSettingsCard";

const PRESET_REASONS = [
  "Personal Leave",
  "Attending Medical Conference",
  "Clinical Case Review Meeting",
  "Emergency / Minor Procedure",
  "Clinic Maintenance / Holiday",
];

const TOMORROW_ISO = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
  new Date(Date.now() + 24 * 60 * 60 * 1000)
);

type BlackoutType = "full_day" | "specific_slots";

interface LeaveEntry {
  id: string;
  date: string;
  reason: string;
  type: BlackoutType;
  blockedSlots?: string[];
  doctorSlug?: string;
}

interface SlotOption {
  value: string; // "HH:MM"
  label: string; // "9:00 AM"
  location?: string;
}

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function buildRange(
  start: string,
  end: string,
  duration: number,
  step: number,
  location?: string
): SlotOption[] {
  const out: SlotOption[] = [];
  if (!start || !end || duration <= 0 || step <= 0) return out;
  for (let t = toMinutes(start); t + duration <= toMinutes(end); t += step) {
    const value = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    out.push({ value, label: formatSlotLabel(value), location });
  }
  return out;
}

interface DoctorOption {
  id: string;
  name: string;
  slug: string;
}

interface ApiClinicSettings {
  slotDuration: number;
  bufferTime: number;
  sessions: { start: string; end: string; location?: string }[];
  weekly: { closed: boolean; sessions: { start: string; end: string; location?: string }[] }[];
  locations: string[];
}

function toClinicTimings(settings: ApiClinicSettings): ClinicTimings {
  const locations = settings.locations.length > 0 ? settings.locations : ["Akurdi Clinic"];
  return {
    slotDuration: String(settings.slotDuration),
    bufferTime: String(settings.bufferTime),
    weekly: Array.from({ length: 7 }, (_, index) => ({
      sessions: (settings.weekly[index]?.sessions || []).map((session) => ({
        start: session.start,
        end: session.end,
        location: session.location || locations[0],
      })),
    })),
    locations,
  };
}

async function apiRequest<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof result === "object" && result !== null && "error" in result
        ? String(result.error)
        : "The availability change could not be saved."
    );
  }
  return result as T;
}

export default function AdminAvailabilityTab() {
  const { canAccess } = useEntitlements();
  const isMulti = canAccess("perDoctorSchedule");

  // '' = clinic defaults, otherwise a doctor slug
  const [pickedDoctor, setPickedDoctor] = useState("");
  const activeDoctor = isMulti ? pickedDoctor : "";
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const activeDoctorName = doctors.find((doctor) => doctor.slug === activeDoctor)?.name;

  // Saved timings: clinic defaults + one set per doctor once they have saved their own
  const [timingsByDoctor, setTimingsByDoctor] = useState<Record<string, ClinicTimings>>({});
  const emptyTimings: ClinicTimings = {
    slotDuration: "45",
    bufferTime: "0",
    weekly: Array.from({ length: 7 }, () => ({ sessions: [] })),
    locations: ["Akurdi Clinic"],
  };
  const defaultTimings = timingsByDoctor[""] || emptyTimings;
  const activeTimings = timingsByDoctor[activeDoctor] || timingsByDoctor[""] || defaultTimings;

  const [overrides, setOverrides] = useState<LeaveEntry[]>([]);

  // Blackout form
  const [date, setDate] = useState(TOMORROW_ISO);
  const [type, setType] = useState<BlackoutType>("full_day");
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const showFeedback = useCallback((next: { type: "success" | "error"; message: string }) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(next);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 3500);
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    const query = activeDoctor ? `?doctorSlug=${encodeURIComponent(activeDoctor)}` : "";
    Promise.all([
      apiRequest<{ settings: ApiClinicSettings }>(`/api/clinic-settings${query}`),
      apiRequest<{ overrides: LeaveEntry[] }>(`/api/availability${query}`),
      apiRequest<{ doctors: DoctorOption[] }>("/api/admin/doctors"),
    ])
      .then(([settingsResult, overridesResult, doctorsResult]) => {
        if (!active) return;
        setTimingsByDoctor((current) => ({
          ...current,
          [activeDoctor]: toClinicTimings(settingsResult.settings),
        }));
        setOverrides(overridesResult.overrides);
        setDoctors(doctorsResult.doctors);
      })
      .catch((error: unknown) => {
        if (active) {
          showFeedback({
            type: "error",
            message: error instanceof Error ? error.message : "Could not load clinic availability.",
          });
        }
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [activeDoctor, showFeedback]);

  // Blackout slots follow the weekday of the chosen date (day-wise timings + location)
  const ALL_SLOTS = useMemo<SlotOption[]>(() => {
    const d = new Date(`${date}T00:00:00`);
    if (isNaN(d.getTime())) return [];
    const duration = Number(activeTimings.slotDuration) || 45;
    const step = duration + (Number(activeTimings.bufferTime) || 0);
    return activeTimings.weekly[d.getDay()].sessions.flatMap((s) =>
      buildRange(s.start, s.end, duration, step, s.location)
    );
  }, [date, activeTimings]);

  const visibleOverrides = useMemo(
    () => [...overrides].sort((a, b) => a.date.localeCompare(b.date)),
    [overrides]
  );

  async function handleSaveTimings(next: ClinicTimings) {
    const weekly = next.weekly.map((day) => ({
      closed: day.sessions.length === 0,
      sessions: day.sessions.map((session) => ({
        start: session.start,
        end: session.end,
        location: session.location,
      })),
    }));
    try {
      const saved = await apiRequest<{ settings: ApiClinicSettings }>(
        "/api/clinic-settings",
        "PUT",
        {
          doctorSlug: activeDoctor || undefined,
          settings: {
            slotDuration: Number(next.slotDuration),
            bufferTime: Number(next.bufferTime),
            sessions: weekly.find((day) => !day.closed)?.sessions || [],
            weekly,
            locations: next.locations,
          },
        }
      );
      setTimingsByDoctor((prev) => ({
        ...prev,
        [activeDoctor]: toClinicTimings(saved.settings),
      }));
      setSelectedSlots([]);
      showFeedback({ type: "success", message: "Your clinic timings are saved." });
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Could not save clinic timings.",
      });
    }
  }

  function handleDateChange(next: string) {
    setDate(next);
    setSelectedSlots([]);
  }

  function toggleSlot(value: string) {
    setSelectedSlots((prev) => (prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!date) {
      showFeedback({ type: "error", message: "Please select a date for the availability override." });
      return;
    }
    if (type === "specific_slots" && selectedSlots.length === 0) {
      showFeedback({ type: "error", message: "Please choose at least one time slot to block." });
      return;
    }

    try {
      const result = await apiRequest<{ override: LeaveEntry }>("/api/availability", "POST", {
        date,
        type,
        doctorSlug: activeDoctor || undefined,
        blockedSlots: type === "specific_slots" ? selectedSlots : [],
        reason: reason.trim() || (type === "full_day" ? "Doctor On Leave" : "Doctor Unavailable"),
      });
      setOverrides((prev) => [...prev, result.override]);
      showFeedback({ type: "success", message: `Availability override applied for ${date}.` });
      setReason("");
      setSelectedSlots([]);
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Could not save the availability override.",
      });
    }
  }

  async function handleDelete(id: string, overrideDate: string) {
    setRestoringId(id);
    try {
      await apiRequest<{ deleted: boolean }>("/api/availability", "DELETE", { id });
      setOverrides((prev) => prev.filter((o) => o.id !== id));
      showFeedback({
        type: "success",
        message: `Availability restored for ${overrideDate}.`,
      });
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Could not restore availability.",
      });
    } finally {
      setRestoringId(null);
    }
  }

  async function handleManualRefresh() {
    setIsRefreshing(true);
    const query = activeDoctor ? `?doctorSlug=${encodeURIComponent(activeDoctor)}` : "";
    try {
      const result = await apiRequest<{ overrides: LeaveEntry[] }>(`/api/availability${query}`);
      setOverrides(result.overrides);
      showFeedback({ type: "success", message: "Availability overrides refreshed." });
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Could not refresh availability.",
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  if (loadingData) {
    return (
      <div className="availability-card" role="status">
        Loading clinic availability...
      </div>
    );
  }

  return (
    <div className="admin-availability-section">
      {feedback && (
        <div className={`admin-alert alert-${feedback.type}`} role="status">
          {feedback.message}
        </div>
      )}

      {/* Which doctor are you managing? */}
      {isMulti && (
        <div className="availability-card" style={{ marginBottom: 16 }}>
          <h3 className="card-heading">Which doctor are you managing?</h3>
          <p className="card-subhead">
            Timings, leave and blocked slots are saved for the doctor you pick here, and only
            change that doctor&apos;s calendar.
          </p>
          <select
            value={pickedDoctor}
            onChange={(e) => {
              setPickedDoctor(e.target.value);
              setSelectedSlots([]);
            }}
            style={{ width: "100%", maxWidth: 360, padding: "10px 12px", borderRadius: 10 }}
          >
            <option value="">Clinic defaults (used when a doctor has no timings of their own)</option>
            {doctors.map((doc) => (
              <option key={doc.slug} value={doc.slug}>
                {doc.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Appointment duration + buffer + working hours (saved for the doctor being managed) */}
      <SlotSettingsCard
        key={activeDoctor || "default"}
        value={activeTimings}
        onSave={handleSaveTimings}
      />

      <div className="availability-layout-grid">
        {/* Availability Form Card */}
        <div className="availability-card form-card">
          <h3 className="card-heading">Set Unavailability / Blackout</h3>
          <p className="card-subhead">
            Specify dates or hours when {activeDoctorName || "the clinic"} will not take appointments.
          </p>

          <form onSubmit={handleSubmit} className="availability-form">
            <div className="form-group datepicker-form-group">
              <label htmlFor="blackout-date">Target Date</label>
              <input
                id="blackout-date"
                type="date"
                className="admin-input"
                value={date}
                min={TOMORROW_ISO}
                onChange={(e) => handleDateChange(e.target.value)}
                required
              />
              <span className="field-hint">Select tomorrow or any upcoming date to block</span>
            </div>

            <div className="form-group">
              <label>Blackout Type</label>
              <div className="type-toggle-group">
                <button
                  type="button"
                  className={`toggle-option ${type === "full_day" ? "active" : ""}`}
                  onClick={() => setType("full_day")}
                >
                  <span className="option-title">Full Day Off / Leave</span>
                  <span className="option-desc">No consultations all day</span>
                </button>
                <button
                  type="button"
                  className={`toggle-option ${type === "specific_slots" ? "active" : ""}`}
                  onClick={() => setType("specific_slots")}
                >
                  <span className="option-title">Specific Time Slots</span>
                  <span className="option-desc">Block only chosen hours</span>
                </button>
              </div>
            </div>

            {type === "specific_slots" && (
              <div className="form-group slot-picker-group">
                <div className="slot-picker-head">
                  <label>Select Slots to Block</label>
                  <div className="slot-quick-actions">
                    <button
                      type="button"
                      onClick={() => setSelectedSlots(ALL_SLOTS.map((s) => s.value))}
                      className="quick-btn"
                    >
                      Select All
                    </button>
                    <button type="button" onClick={() => setSelectedSlots([])} className="quick-btn">
                      Clear
                    </button>
                  </div>
                </div>

                {ALL_SLOTS.length === 0 && (
                  <span className="field-hint">
                    The doctor does not sit on this weekday (see Clinic Timings above).
                  </span>
                )}
                <div className="slot-chips-grid">
                  {ALL_SLOTS.map((s) => {
                    const isSelected = selectedSlots.includes(s.value);
                    return (
                      <button
                        key={`${s.value}-${s.location}`}
                        type="button"
                        className={`slot-chip ${isSelected ? "chip-blocked" : ""}`}
                        onClick={() => toggleSlot(s.value)}
                      >
                        <span>{s.label}</span>
                        {s.location && new Set(ALL_SLOTS.map((x) => x.location)).size > 1 ? (
                          <span className="chip-loc">{s.location}</span>
                        ) : null}
                        {isSelected ? <span className="chip-mark">&times; Block</span> : null}
                      </button>
                    );
                  })}
                </div>
                <span className="field-hint">
                  {selectedSlots.length} slot{selectedSlots.length === 1 ? "" : "s"} selected to block
                </span>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="override-reason">Reason / Note for Blackout</label>
              <input
                type="text"
                id="override-reason"
                placeholder="e.g. Attending Conference, Personal leave, Seminar"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="admin-input"
              />

              <div className="preset-tags-wrap">
                <span className="preset-label">Quick Presets:</span>
                {PRESET_REASONS.map((preset) => (
                  <button key={preset} type="button" className="preset-tag-btn" onClick={() => setReason(preset)}>
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-save-override">
              Apply Doctor Blackout
            </button>
          </form>
        </div>

        {/* Existing Overrides List Card */}
        <div className="availability-card list-card">
          <div className="list-card-header">
            <div>
              <h3 className="card-heading">Active Doctor Overrides</h3>
              <p className="card-subhead">
                {overrides.length} leave / blackout rule{overrides.length === 1 ? "" : "s"} registered
              </p>
            </div>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="btn-refresh"
              title="Refresh list"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>

          {overrides.length === 0 ? (
            <div className="empty-overrides-state">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" style={{ marginInline: "auto" }}>
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <p>No active doctor leaves or blackouts registered.</p>
              <small>All days in the weekly schedule are currently open for patient booking.</small>
            </div>
          ) : (
            <div className="overrides-table-wrapper">
              <table className="admin-table overrides-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    {isMulti && <th>Doctor</th>}
                    <th>Type</th>
                    <th>Blocked Details</th>
                    <th>Reason</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOverrides.map((item) => {
                    const isRestoring = restoringId === item.id;
                    const parsedDate = new Date(`${item.date}T00:00:00`);
                    const valid = !isNaN(parsedDate.getTime());
                    const formattedDate = valid
                      ? parsedDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                      : item.date;
                    const weekdayLabel = valid
                      ? parsedDate.toLocaleDateString("en-IN", { weekday: "long" })
                      : "";

                    return (
                      <tr key={item.id}>
                        <td className="col-override-date">
                          <div className="override-date-cell">
                            <strong>{formattedDate}</strong>
                            <span>{weekdayLabel || item.date}</span>
                          </div>
                        </td>
                        {isMulti && (
                          <td className="col-override-doctor">
                            <span className="override-reason-text">
                              {doctors.find((doctor) => doctor.slug === item.doctorSlug)?.name || "Whole clinic"}
                            </span>
                          </td>
                        )}
                        <td className="col-override-type">
                          <span className={`override-type-pill ${item.type}`}>
                            {item.type === "full_day" ? "Full Day Off" : "Partial Slots"}
                          </span>
                        </td>
                        <td className="col-override-details">
                          {item.type === "full_day" ? (
                            <span className="full-day-blocked-text">All clinic slots blocked</span>
                          ) : (
                            <div className="blocked-slots-badges">
                              {item.blockedSlots?.map((slotVal) => (
                                <span key={slotVal} className="slot-badge-mini">
                                  {formatSlotLabel(slotVal)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="col-override-reason">
                          <span className="override-reason-text">{item.reason || "Doctor unavailable"}</span>
                        </td>
                        <td className="col-override-action">
                          <button
                            type="button"
                            className="btn-delete-override"
                            disabled={isRestoring}
                            onClick={() => handleDelete(item.id, item.date)}
                            title="Restore availability on this date"
                          >
                            {isRestoring ? "Restoring..." : "Restore"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}