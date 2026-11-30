"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Appointment, PatientRecord } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import { initialDoctors } from "@/fixtures/dashboard";
import DoctorCell from "../DoctorCell";
import AdminAppointmentCalendar from "../AdminAppointmentCalendar";
import AdminBookAppointmentModal from "../AdminBookAppointmentModal";
import AdminRescheduleModal from "../AdminRescheduleModal";
import PrescriptionModal from "../PrescriptionModal";
import PatientHistoryModal from "../PatientHistoryModal";
import {
  IconPlus,
  IconCalendar,
  IconTable,
  IconTrash,
  IconCheck,
  IconPill,
  IconFileText,
  IconVideo,
  IconBuilding,
} from "../AdminIcons";

/* ---------------------------------------------------------------------------
   Small local icons (search / filter / clear) so this file does not depend on
   extra exports from AdminIcons.
--------------------------------------------------------------------------- */
function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function FilterIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );
}

function CrossIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ClockIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  );
}

/* Prototype "today" / "tomorrow" (matches the fixture dates) */
const TODAY_ISO = "2026-11-27";
const TOMORROW_ISO = "2026-11-28";
const TOAST_MS = 2800;

type StatusValue = "confirmed" | "completed" | "cancelled";

interface AdminAppointmentsTabProps {
  appointments: Appointment[];
  patients: PatientRecord[];
  onUpdateAppointment: (updated: Appointment) => void;
  onAddAppointment: (newAppt: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
}

export default function AdminAppointmentsTab({
  appointments,
  patients,
  onUpdateAppointment,
  onAddAppointment,
  onDeleteAppointment,
}: AdminAppointmentsTabProps) {
  const { canAccess } = useEntitlements();
  const isMulti = canAccess("multiDoctor");
  const hasOnline = canAccess("onlineConsultation");

  const [viewMode, setViewMode] = useState<"table" | "calendar">("table");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");

  // Modals
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookingDate, setBookingDate] = useState<string | undefined>(undefined);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rxTarget, setRxTarget] = useState<Appointment | null>(null);
  const [historyTarget, setHistoryTarget] = useState<PatientRecord | null>(null);

  // Toast (uses the global .clinic-toast-* styles)
  const [toastMessage, setToastMessage] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMessage(msg);
    toastTimer.current = setTimeout(() => setToastMessage(""), TOAST_MS);
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    dateFilter !== "all" ||
    statusFilter !== "all" ||
    paymentFilter !== "all" ||
    doctorFilter !== "all" ||
    modeFilter !== "all";

  function handleResetFilters() {
    setSearch("");
    setDateFilter("all");
    setStatusFilter("all");
    setPaymentFilter("all");
    setDoctorFilter("all");
    setModeFilter("all");
  }

  // How many bookings each patient has (drives the "N Bookings" pill)
  const bookingCounts = useMemo(() => {
    const map = new Map<string, number>();
    appointments.forEach((a) => {
      const key = a.patientPhone || a.patientName;
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [appointments]);

  const filtered = useMemo(() => {
    return appointments.filter((appt) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          appt.patientName.toLowerCase().includes(q) ||
          appt.patientPhone.includes(q) ||
          appt.doctorName.toLowerCase().includes(q) ||
          (appt.notes && appt.notes.toLowerCase().includes(q));
        if (!matches) return false;
      }
      if (dateFilter === "today" && appt.date !== TODAY_ISO) return false;
      if (dateFilter === "tomorrow" && appt.date !== TOMORROW_ISO) return false;
      if (dateFilter === "upcoming" && !(appt.date >= TODAY_ISO && appt.status !== "cancelled")) return false;
      if (dateFilter === "past" && !(appt.date < TODAY_ISO)) return false;
      if (statusFilter !== "all" && appt.status !== statusFilter) return false;
      if (paymentFilter !== "all" && appt.paymentStatus !== paymentFilter) return false;
      if (isMulti && doctorFilter !== "all" && appt.doctorSlug !== doctorFilter) return false;
      if (hasOnline && modeFilter !== "all") {
        if (modeFilter === "online" && !appt.consultationMode.includes("Online")) return false;
        if (modeFilter === "offline" && !appt.consultationMode.includes("Offline")) return false;
      }
      return true;
    });
  }, [appointments, search, dateFilter, statusFilter, paymentFilter, doctorFilter, modeFilter, isMulti, hasOnline]);

  function findPatient(appt: Appointment): PatientRecord {
    return patients.find((p) => p.name === appt.patientName) || patients[0];
  }

  function handleStatusChange(appt: Appointment, newStatus: StatusValue) {
    onUpdateAppointment({ ...appt, status: newStatus });
    showToast(`Appointment status updated to ${newStatus}`);
  }

  function handleMarkPaid(appt: Appointment) {
    onUpdateAppointment({ ...appt, paymentStatus: "paid" });
    showToast("Payment marked as paid");
  }

  function handleRescheduleConfirm(id: string, newDate: string, newTime: string, reason: string) {
    const target = appointments.find((a) => a.id === id);
    if (target) {
      onUpdateAppointment({
        ...target,
        date: newDate,
        time: newTime,
        notes: target.notes ? `${target.notes} · Rescheduled: ${reason}` : `Rescheduled: ${reason}`,
      });
      showToast(`Appointment rescheduled to ${newDate} at ${newTime}`);
    }
    setRescheduleTarget(null);
  }

  return (
    <div className="tab-pane-fade">
      {/* ------------------------------------------------------------------
          Header row
      ------------------------------------------------------------------ */}
      <div className="directory-header-row">
        <div>
          <h3 className="section-title">Appointments &amp; Bookings</h3>
          <p className="section-subtitle">
            Manage patient bookings, monitor daily clinic schedules, and coordinate consultations.
          </p>
        </div>

        <div className="appt-header-actions">
          <div className="view-mode-toggle" role="group" aria-label="Switch view format">
            <button
              type="button"
              className={`btn-view-toggle ${viewMode === "table" ? "active" : ""}`}
              onClick={() => setViewMode("table")}
              title="Tabular View"
            >
              <IconTable size={15} />
              <span>Table</span>
            </button>
            <button
              type="button"
              className={`btn-view-toggle ${viewMode === "calendar" ? "active" : ""}`}
              onClick={() => setViewMode("calendar")}
              title="Interactive Calendar View"
            >
              <IconCalendar size={15} />
              <span>Calendar</span>
            </button>
          </div>

          <button
            type="button"
            className="btn-admin-primary"
            title="Book new appointment"
            onClick={() => {
              setBookingDate(TODAY_ISO);
              setShowBookModal(true);
            }}
          >
            <IconPlus size={15} />
            <span>Book Appointment</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------------
          Search + filters toolbar card
      ------------------------------------------------------------------ */}
      <div className="directory-toolbar-card">
        <div className="directory-toolbar-grid appt-toolbar-grid">
          {/* Search */}
          <div className="search-input-wrap">
            <span className="search-icon-box" aria-hidden="true">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="directory-search-input"
              placeholder="Search by patient name, phone, doctor or reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="btn-clear-search"
                onClick={() => setSearch("")}
                title="Clear search query"
              >
                <CrossIcon />
              </button>
            )}
          </div>

          {/* Date */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <IconCalendar size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              <option value="all">All Dates</option>
              <option value="today">Today (27 Nov)</option>
              <option value="tomorrow">Tomorrow (28 Nov)</option>
              <option value="upcoming">Upcoming Only</option>
              <option value="past">Past History</option>
            </select>
          </div>

          {/* Status */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <FilterIcon size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Payment */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <FilterIcon size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="all">All Payments</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          {/* Doctor (picker on Multi/Full, fixed doctor on Solo) */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <FilterIcon size={14} />
            </span>
            {isMulti ? (
              <select
                className="directory-filter-select"
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                aria-label="Filter by doctor"
              >
                <option value="all">All Doctors</option>
                {initialDoctors.map((doc) => (
                  <option key={doc.slug} value={doc.slug}>
                    {doc.name}
                  </option>
                ))}
              </select>
            ) : (
              <select
                className="directory-filter-select"
                value="solo"
                disabled
                title="Upgrade to Multi Plan for multi-doctor filtering"
                aria-label="Doctor"
              >
                <option value="solo">{initialDoctors[0].name}</option>
              </select>
            )}
          </div>

          {/* Mode (Full plan only) */}
          {hasOnline && (
            <div className="filter-select-wrap">
              <span className="filter-icon-box" aria-hidden="true">
                <IconBuilding size={14} />
              </span>
              <select
                className="directory-filter-select"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
              >
                <option value="all">All Modes ({appointments.length})</option>
                <option value="offline">In-Clinic (Offline)</option>
                <option value="online">Online (Google Meet)</option>
              </select>
            </div>
          )}
        </div>

        {/* Results row */}
        <div className="directory-results-row">
          <span>
            Showing <strong>{filtered.length}</strong> scheduled consultation
            {filtered.length === 1 ? "" : "s"}
            {appointments.length > filtered.length && (
              <span className="results-total-sub"> ({appointments.length} total recorded)</span>
            )}
          </span>
          {hasActiveFilters && (
            <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
              <CrossIcon />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------
          Main view: calendar or table
      ------------------------------------------------------------------ */}
      {viewMode === "calendar" ? (
        <AdminAppointmentCalendar
          appointments={filtered}
          onSelectAppointment={(appt) => setHistoryTarget(findPatient(appt))}
          onQuickBook={(dateIso) => {
            setBookingDate(dateIso);
            setShowBookModal(true);
          }}
        />
      ) : (
        <div className="admin-table-card">
          {filtered.length === 0 ? (
            <div className="admin-empty-state">
              <div className="admin-empty-icon">
                <IconCalendar size={28} />
              </div>
              <h4>
                {appointments.length === 0 && !hasActiveFilters
                  ? "No Appointments Available"
                  : "No Appointments Match the Chosen Filter"}
              </h4>
              <p>
                {appointments.length === 0 && !hasActiveFilters
                  ? "There are currently no booked appointments. New patient bookings will appear here automatically."
                  : "No appointment records matched your current search or filter criteria. Try resetting the filters below."}
              </p>
              {hasActiveFilters && (
                <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Mode</th>
                    {isMulti && <th>Doctor</th>}
                    <th>Patient Details</th>
                    <th>Visit &amp; Notes</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th className="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((appt) => {
                    const patient = findPatient(appt);
                    const isOnline = appt.consultationMode.includes("Online");
                    const bookingCount = bookingCounts.get(appt.patientPhone || appt.patientName) || 1;
                    const status = (appt.status || "confirmed") as StatusValue;

                    return (
                      <tr key={appt.id}>
                        {/* Date & time */}
                        <td>
                          <div className="cell-datetime">
                            <strong>{appt.date}</strong>
                            <span>{appt.time}</span>
                          </div>
                        </td>

                        {/* Mode */}
                        <td>
                          <span className={`mode-pill ${isOnline ? "mode-online" : "mode-offline"}`}>
                            {isOnline ? "Online Meet" : "In-Clinic"}
                          </span>
                        </td>

                        {/* Doctor (Multi / Full only) */}
                        {isMulti && (
                          <td>
                            <DoctorCell
                              doctorSlug={appt.doctorSlug}
                              doctorName={appt.doctorName}
                              canChange={isMulti}
                              onChangeDoctor={(slug) => {
                                const doc = initialDoctors.find((d) => d.slug === slug);
                                if (doc) {
                                  onUpdateAppointment({ ...appt, doctorSlug: doc.slug, doctorName: doc.name });
                                  showToast(`Assigned appointment to ${doc.name}`);
                                }
                              }}
                            />
                          </td>
                        )}

                        {/* Patient */}
                        <td>
                          <div className="cell-patient">
                            <div className="patient-name-row">
                              <button
                                type="button"
                                className="patient-name-link"
                                onClick={() => setHistoryTarget(patient)}
                              >
                                {appt.patientName}
                              </button>
                              {bookingCount > 1 && (
                                <button
                                  type="button"
                                  className="patient-repeat-count-pill"
                                  title="Click to view all consultations for this patient"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setHistoryTarget(patient);
                                  }}
                                >
                                  {bookingCount} Bookings
                                </button>
                              )}
                            </div>
                            <span className="patient-meta">
                              Age {appt.patientAge || 30} &bull; {appt.patientGender || "M"} &bull; {appt.patientPhone}
                            </span>
                          </div>
                        </td>

                        {/* Visit & notes */}
                        <td>
                          <span className="reason-pill">{appt.visitType}</span>
                          {appt.notes && (
                            <p className="cell-patient-note" title={appt.notes}>
                              &ldquo;{appt.notes}&rdquo;
                            </p>
                          )}
                        </td>

                        {/* Status */}
                        <td>
                          <select
                            className={`status-dropdown status-${status}`}
                            value={status}
                            onChange={(e) => handleStatusChange(appt, e.target.value as StatusValue)}
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>

                        {/* Payment */}
                        <td>
                          <div className="cell-payment-wrap">
                            <span className={`payment-pill pill-${appt.paymentStatus === "paid" ? "paid" : "pending"}`}>
                              {appt.paymentStatus === "paid" ? `Paid ₹${appt.fee}` : "Pending"}
                            </span>
                            {appt.paymentStatus !== "paid" && (
                              <button
                                type="button"
                                className="btn-mark-paid"
                                onClick={() => handleMarkPaid(appt)}
                              >
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Actions */}
                        <td>
                          <div className="cell-actions-wrap">
                            <button
                              type="button"
                              className="action-pill action-pill-notes"
                              title="View Patient Details & Clinical Notes"
                              onClick={() => setHistoryTarget(patient)}
                            >
                              <IconFileText size={13} />
                              <span>Notes</span>
                            </button>

                            <button
                              type="button"
                              className="action-pill action-pill-rx"
                              title="Write, print or email prescription"
                              onClick={() => setRxTarget(appt)}
                            >
                              <IconPill size={13} />
                              <span>Prescription</span>
                            </button>

                            <button
                              type="button"
                              className="action-pill action-pill-reschedule"
                              title="Reschedule appointment date & time"
                              onClick={() => setRescheduleTarget(appt)}
                            >
                              <ClockIcon size={13} />
                              <span>Reschedule</span>
                            </button>

                            {isOnline && appt.meetLink ? (
                              <a
                                href={appt.meetLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="action-pill action-pill-meet"
                                title="Join Google Meet Video Consultation"
                              >
                                <IconVideo size={13} />
                                <span>Meet</span>
                              </a>
                            ) : (
                              <span className="action-pill action-pill-clinic" title="In-Clinic Visit">
                                <IconBuilding size={13} />
                                <span>In-Clinic</span>
                              </span>
                            )}

                            <button
                              type="button"
                              className="action-pill action-pill-del"
                              title="Cancel / Delete Appointment"
                              onClick={() => {
                                if (confirm(`Delete appointment for ${appt.patientName}?`)) {
                                  onDeleteAppointment(appt.id);
                                  showToast("Appointment deleted");
                                }
                              }}
                            >
                              <IconTrash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------
          Toast (top-right, same look as the old project)
      ------------------------------------------------------------------ */}
      {toastMessage && (
        <div className="clinic-toast-container" role="status" aria-live="polite">
          <div className="clinic-toast-card toast-success">
            <span className="toast-icon-wrap">
              <IconCheck size={16} />
            </span>
            <div className="toast-content">
              <span className="toast-title">Done</span>
              <p className="toast-message">{toastMessage}</p>
            </div>
            <button
              type="button"
              className="toast-close-btn"
              aria-label="Dismiss"
              onClick={() => setToastMessage("")}
            >
              <CrossIcon size={14} />
            </button>
            <span className="toast-progress-bar" style={{ animationDuration: `${TOAST_MS}ms` }} />
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------
          Modals
      ------------------------------------------------------------------ */}
      {showBookModal && (
        <AdminBookAppointmentModal
          initialDate={bookingDate}
          onClose={() => setShowBookModal(false)}
          onBook={(newAppt) => {
            onAddAppointment(newAppt);
            setShowBookModal(false);
            showToast(`Appointment booked for ${newAppt.patientName}`);
          }}
        />
      )}

      {rescheduleTarget && (
        <AdminRescheduleModal
          appointment={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onConfirm={handleRescheduleConfirm}
        />
      )}

      {rxTarget && (
        <PrescriptionModal
          appointment={rxTarget}
          onClose={() => setRxTarget(null)}
          onSave={(rx) => {
            setRxTarget(null);
            showToast(`Prescription saved and sent for ${rx.patientName}`);
          }}
        />
      )}

      {historyTarget && (
        <PatientHistoryModal
          patient={historyTarget}
          onClose={() => setHistoryTarget(null)}
          onPrescribe={(p) => {
            setHistoryTarget(null);
            setRxTarget({
              id: `A-${Date.now()}`,
              date: TODAY_ISO,
              time: "12:00",
              patientName: p.name,
              patientPhone: p.phone,
              patientAge: p.age,
              patientGender: p.gender,
              doctorName: "Dr. Tejas Kolhe",
              doctorSlug: "tejas-kolhe",
              visitType: "Follow-up",
              consultationMode: "In-Clinic (Offline)",
              status: "confirmed",
              paymentStatus: "paid",
              fee: 800,
            });
          }}
        />
      )}
    </div>
  );
}