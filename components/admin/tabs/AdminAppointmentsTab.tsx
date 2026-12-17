"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Appointment,
  MedicineInventoryItem,
  PathologySample,
  PatientRecord,
  PrescriptionRecord,
} from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import DoctorCell from "../DoctorCell";
import AdminAppointmentCalendar from "../AdminAppointmentCalendar";
import AdminBookAppointmentModal from "../AdminBookAppointmentModal";
import AdminRescheduleModal from "../AdminRescheduleModal";
import PrescriptionModal from "../PrescriptionModal";
import PatientHistoryModal from "../PatientHistoryModal";
import { patientFromAppointment } from "../patient-from-appointment";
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
  IconRefresh,
} from "../AdminIcons";

/* Small local icons (search / filter / clear) so this file does not depend on
   extra exports from AdminIcons. */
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

/* Prototype "today" (matches the fixture dates) */
const TODAY_ISO = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const TOAST_MS = 2800;

type StatusValue = Appointment["status"];
type SortValue = "latest" | "oldest" | "name" | "amount";

interface AdminAppointmentsTabProps {
  appointments: Appointment[];
  patients: PatientRecord[];
  pathologySamples: PathologySample[];
  doctors: { name: string; slug: string }[];
  medicines: MedicineInventoryItem[];
  currentUserName: string;
  currentUserDoctorSlug?: string | null;
  onCreatePatient: (patient: PatientRecord) => Promise<PatientRecord | null>;
  onUpdatePatient: (updated: PatientRecord) => Promise<boolean>;
  onSavePrescription: (prescription: PrescriptionRecord, options?: { sendWhatsApp?: boolean }) => Promise<false | { saved: true; emailSent: boolean; emailError?: string; whatsappSent?: boolean; whatsappError?: string }>;
  onUpdateAppointment: (updated: Appointment) => Promise<boolean>;
  onAddAppointment: (newAppt: Appointment) => Promise<boolean | { saved: true; emailSent: boolean; emailError?: string; smsSent: boolean; smsError?: string; whatsappSent?: boolean; whatsappError?: string }>;
  onDeleteAppointment: (id: string) => Promise<boolean>;
}

export default function AdminAppointmentsTab({
  appointments,
  patients,
  pathologySamples,
  doctors,
  medicines,
  currentUserName,
  currentUserDoctorSlug,
  onCreatePatient,
  onUpdatePatient,
  onSavePrescription,
  onUpdateAppointment,
  onAddAppointment,
  onDeleteAppointment,
}: AdminAppointmentsTabProps) {
  const { canAccess, hasFeature } = useEntitlements();
  const isMulti = canAccess("multiDoctor");

  const [viewMode, setViewMode] = useState<"table" | "calendar">("table");
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortValue>("latest");

  // Modals
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookingDate, setBookingDate] = useState<string | undefined>(undefined);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rxTarget, setRxTarget] = useState<Appointment | null>(null);
  const [rxAllergies, setRxAllergies] = useState<string[]>([]);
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
    modeFilter !== "all" ||
    doctorFilter !== "all" ||
    statusFilter !== "all" ||
    dateFilter !== "all" ||
    sortBy !== "latest";

  function handleResetFilters() {
    setSearch("");
    setModeFilter("all");
    setDoctorFilter("all");
    setStatusFilter("all");
    setDateFilter("all");
    setSortBy("latest");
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
    const result = appointments.filter((appt) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          appt.patientName.toLowerCase().includes(q) ||
          appt.patientPhone.includes(q) ||
          appt.doctorName.toLowerCase().includes(q) ||
          (appt.visitType && appt.visitType.toLowerCase().includes(q)) ||
          (appt.notes && appt.notes.toLowerCase().includes(q)) ||
          (appt.formResponses || []).some((response) => `${response.label} ${response.value}`.toLowerCase().includes(q));
        if (!matches) return false;
      }
      if (modeFilter === "online" && !appt.consultationMode.includes("Online")) return false;
      if (modeFilter === "offline" && !appt.consultationMode.includes("Offline")) return false;
      if (isMulti && doctorFilter !== "all") {
        if (doctorFilter === "unassigned" ? Boolean(appt.doctorSlug) : appt.doctorSlug !== doctorFilter) {
          return false;
        }
      }
      if (statusFilter !== "all" && appt.status !== statusFilter) return false;
      if (dateFilter === "today" && appt.date !== TODAY_ISO) return false;
      if (dateFilter === "upcoming" && !(appt.date >= TODAY_ISO && appt.status !== "cancelled")) return false;
      if (dateFilter === "past" && !(appt.date < TODAY_ISO)) return false;
      return true;
    });

    result.sort((a, b) => {
      const dtA = `${a.date}T${a.time}`;
      const dtB = `${b.date}T${b.time}`;
      if (sortBy === "latest") return dtB.localeCompare(dtA);
      if (sortBy === "oldest") return dtA.localeCompare(dtB);
      if (sortBy === "name") return a.patientName.localeCompare(b.patientName);
      if (sortBy === "amount") return (b.fee || 0) - (a.fee || 0);
      return 0;
    });

    return result;
  }, [appointments, search, modeFilter, doctorFilter, statusFilter, dateFilter, sortBy, isMulti]);

  function findPatient(appt: Appointment): PatientRecord {
    return patientFromAppointment(appt, patients, appointments);
  }

  async function handleStatusChange(appt: Appointment, newStatus: StatusValue) {
    const saved = await onUpdateAppointment({ ...appt, status: newStatus });
    showToast(saved ? `Appointment status updated to ${newStatus}` : "Could not update appointment.");
  }

  async function handleMarkPaid(appt: Appointment) {
    const saved = await onUpdateAppointment({ ...appt, paymentStatus: "paid" });
    showToast(saved ? "Payment marked as paid" : "Could not update payment status.");
  }

  async function handleRescheduleConfirm(
    id: string,
    newDate: string,
    newTime: string,
    reason: string,
    consultationMode: Appointment["consultationMode"],
    meetLink?: string,
    rescheduleNotes?: string
  ) {
    const target = appointments.find((a) => a.id === id);
    if (target) {
      const saved = await onUpdateAppointment({
        ...target,
        date: newDate,
        time: newTime,
        consultationMode,
        meetLink: consultationMode === "Online Video (Google Meet)" ? meetLink : undefined,
        notes: [target.notes, `Rescheduled: ${reason}`, rescheduleNotes ? `Reschedule notes: ${rescheduleNotes}` : ""].filter(Boolean).join(" · "),
      });
      showToast(saved ? `Appointment rescheduled to ${newDate} at ${newTime}` : "Could not reschedule appointment.");
      if (saved) setRescheduleTarget(null);
    }
  }

  return (
    <div className="tab-pane-fade">
      {/* Appointments Header Row */}
      <div className="directory-header-row">
        <div>
          <h3 className="section-title">Appointments &amp; Bookings</h3>
          <p className="section-subtitle">
            Manage patient bookings, monitor daily clinic schedules, and coordinate consultations.
          </p>
        </div>

        {/* View Mode Toggle and Primary Actions */}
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
            <IconPlus />
            <span>Book Appointment</span>
          </button>

          <button
            type="button"
            className="btn-reload"
            title="Refresh records"
            onClick={() => showToast("Appointments refreshed")}
          >
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search and Filters Toolbar Card */}
      <div className="directory-toolbar-card">
        <div className="directory-toolbar-grid appt-toolbar-grid">
          {/* 1. Live Search Input */}
          <div className="search-input-wrap">
            <span className="search-icon-box" aria-hidden="true">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="directory-search-input"
              placeholder="Search by patient name, phone, doctor, reason..."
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

          {/* 2. Consultation Mode Filter */}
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

          {/* 2b. Doctor Filter */}
          {isMulti && (
            <div className="filter-select-wrap">
              <span className="filter-icon-box" aria-hidden="true">
                <FilterIcon size={14} />
              </span>
              <select
                className="directory-filter-select"
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                aria-label="Filter by doctor"
              >
                <option value="all">All Doctors</option>
                {doctors.map((doc) => (
                  <option key={doc.slug} value={doc.slug}>
                    {doc.name}
                  </option>
                ))}
                <option value="unassigned">Not assigned to a doctor</option>
              </select>
            </div>
          )}

          {/* 3. Status Filter */}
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

          {/* 4. Timeframe Filter */}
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
              <option value="today">Today Only</option>
              <option value="upcoming">Upcoming Only</option>
              <option value="past">Past History</option>
            </select>
          </div>

          {/* 5. Sort Dropdown */}
          <div className="filter-select-wrap">
            <select
              className="directory-filter-select sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortValue)}
            >
              <option value="latest">Sort: Date (Latest First)</option>
              <option value="oldest">Sort: Date (Oldest First)</option>
              <option value="name">Sort: Patient Name (A to Z)</option>
              <option value="amount">Sort: Fee (High to Low)</option>
            </select>
          </div>
        </div>

        {/* Results row at bottom of card */}
        <div className="directory-results-row">
          <span>
            Showing <strong>{filtered.length}</strong> scheduled patient booking
            {filtered.length === 1 ? "" : "s"}
            {appointments.length > filtered.length && (
              <span className="results-total-sub">
                {" "}
                ({appointments.length} total consultation{appointments.length === 1 ? "" : "s"} recorded)
              </span>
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

      {/* Main View Area: Calendar View vs Table View */}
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
                  ? "There are currently no booked appointments in the database. New patient bookings will appear here automatically."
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
                    <th>Health Concern</th>
                    <th>Status</th>
                    {hasFeature("payments_billing") && <th>Payment</th>}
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
                        <td>
                          <div className="cell-datetime">
                            <strong>{appt.date}</strong>
                            <span>{appt.time}</span>
                          </div>
                        </td>

                        <td>
                          {(!isOnline || hasFeature("online_consultation")) && (
                            <span className={`mode-pill ${isOnline ? "mode-online" : "mode-offline"}`}>
                              {isOnline ? "Online Meet" : "In-Clinic"}
                            </span>
                          )}
                        </td>

                        {isMulti && (
                          <td>
                            <DoctorCell
                              doctorSlug={appt.doctorSlug}
                              doctorName={appt.doctorName}
                              doctors={doctors}
                              canChange={isMulti}
                              onChangeDoctor={(slug) => {
                                const doc = doctors.find((d) => d.slug === slug);
                                if (doc) {
                                  void onUpdateAppointment({
                                    ...appt,
                                    doctorSlug: doc.slug,
                                    doctorName: doc.name,
                                  }).then((saved) =>
                                    showToast(saved ? `Assigned appointment to ${doc.name}` : "Could not assign doctor.")
                                  );
                                }
                              }}
                            />
                          </td>
                        )}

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
                                  title="Click to view all consultations for this patient in the patient details dialog"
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
                              Age {appt.patientAge || "—"} &bull; {appt.patientPhone}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className="reason-pill">{appt.visitType}</span>
                          {appt.notes && (
                            <p className="cell-patient-note" title={appt.notes}>
                              &ldquo;{appt.notes}&rdquo;
                            </p>
                          )}
                          {!!appt.formResponses?.length && <p className="cell-form-response" title={appt.formResponses.map((response) => `${response.label}: ${response.value}`).join("\n")}>
                            Form answers: {appt.formResponses.slice(0, 2).map((response) => `${response.label}: ${response.value}`).join(" · ")}{appt.formResponses.length > 2 ? ` · +${appt.formResponses.length - 2} more` : ""}
                          </p>}
                        </td>

                        <td>
                          <select
                            className={`status-dropdown status-${status}`}
                            value={status}
                            onChange={(e) => handleStatusChange(appt, e.target.value as StatusValue)}
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                            <option value="no-show">No-show</option>
                          </select>
                        </td>

                        {hasFeature("payments_billing") && <td>
                          <div className="cell-payment-wrap">
                            <span className={`payment-pill pill-${appt.paymentStatus || "paid"}`}>
                              {appt.paymentStatus === "paid"
                                ? `Paid ₹${appt.fee}`
                                : appt.paymentStatus === "refunded"
                                  ? "Refunded"
                                  : "Pending"}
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
                        </td>}

                        <td>
                          <div className="cell-actions-wrap">
                            {(hasFeature("emr_vitals") || hasFeature("emr_history") || hasFeature("emr_visit_notes") || hasFeature("pathology_workflow")) && <button
                              type="button"
                              className="action-pill action-pill-notes"
                              title="View Patient Details & Clinical Notes"
                              onClick={() => setHistoryTarget(patient)}
                            >
                              <IconFileText size={13} />
                              <span>Notes</span>
                            </button>}

                            {hasFeature("prescriptions_rx") && <button
                              type="button"
                              className="action-pill action-pill-rx"
                              title="Write, print or email prescription (Doctor only)"
                              onClick={() => {
                                setRxAllergies(findPatient(appt).medicalHistory.allergies);
                                setRxTarget(appt);
                              }}
                            >
                              <IconPill size={13} />
                              <span>Prescription</span>
                            </button>}

                            <button
                              type="button"
                              className="action-pill action-pill-reschedule"
                              title="Reschedule appointment date & time"
                              onClick={() => setRescheduleTarget(appt)}
                            >
                              <IconCalendar size={13} />
                              <span>Reschedule</span>
                            </button>

                            {isOnline && appt.meetLink && hasFeature("online_consultation") ? (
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
                            ) : !isOnline ? (
                              <span className="action-pill action-pill-clinic" title="In-Clinic Visit">
                                <IconBuilding size={13} />
                                <span>In-Clinic</span>
                              </span>
                            ) : null}

                            <button
                              type="button"
                              className="action-pill action-pill-del"
                              title="Cancel / Delete Appointment"
                              onClick={() => {
                                if (confirm(`Delete appointment for ${appt.patientName}?`)) {
                                  void onDeleteAppointment(appt.id).then((deleted) =>
                                    showToast(deleted ? "Appointment deleted" : "Could not delete appointment.")
                                  );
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

      {/* Toast */}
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

      {/* Modals */}
      {showBookModal && (
        <AdminBookAppointmentModal
          initialDate={bookingDate}
          doctors={doctors}
          appointments={appointments}
          fallbackDoctor={{
            name: appointments.find((appointment) => appointment.doctorName && appointment.doctorName !== "Unassigned")?.doctorName || currentUserName || "Clinic Doctor",
            slug: appointments.find((appointment) => appointment.doctorSlug)?.doctorSlug || currentUserDoctorSlug || "",
          }}
          onClose={() => setShowBookModal(false)}
          onBook={async (newAppt) => {
            const saved = await onAddAppointment(newAppt);
            if (saved) {
              setShowBookModal(false);
              if (typeof saved === "boolean") {
                showToast(`Appointment booked for ${newAppt.patientName}`);
              } else {
                const failures = [
                  !saved.emailSent ? `email failed: ${saved.emailError || "check MSG91 settings"}` : "",
                  !saved.smsSent ? `SMS failed: ${saved.smsError || "check MSG91 settings"}` : "",
                  !saved.whatsappSent ? `WhatsApp failed: ${saved.whatsappError || "connect the clinic number"}` : "",
                ].filter(Boolean);
                showToast(failures.length
                  ? `Appointment booked; ${failures.join("; ")}`
                  : `Appointment booked for ${newAppt.patientName}; email, SMS and WhatsApp sent.`);
              }
            } else {
              showToast("Could not save appointment.");
            }
          }}
        />
      )}

      {rescheduleTarget && (
        <AdminRescheduleModal
          appointment={rescheduleTarget}
          appointments={appointments}
          onClose={() => setRescheduleTarget(null)}
          onConfirm={handleRescheduleConfirm}
        />
      )}

      {rxTarget && (
        <PrescriptionModal
          appointment={rxTarget}
          patientAllergies={rxAllergies}
          latestVitals={patientFromAppointment(rxTarget, patients, appointments).vitalsHistory[0]}
          medicineOptions={medicines}
          onClose={() => {
            setRxTarget(null);
            setRxAllergies([]);
          }}
          onSave={async (rx, options) => {
            const result = await onSavePrescription(rx, options);
            if (result && (options?.sendWhatsApp ? result.whatsappSent : result.emailSent)) {
              setRxTarget(null);
              setRxAllergies([]);
              showToast(options?.sendWhatsApp
                ? `Prescription PDF sent to ${rx.patientName} by WhatsApp${result.emailSent ? " and email" : ""}`
                : `Prescription saved and emailed to ${rx.patientEmail}`);
            } else if (!result) {
              showToast("Could not save prescription.");
            }
            return result;
          }}
        />
      )}

      {historyTarget && (
        <PatientHistoryModal
          patient={historyTarget}
          appointments={appointments}
          pathologySamples={pathologySamples}
          onClose={() => setHistoryTarget(null)}
          onUpdatePatient={async (updated) => {
            const patient = updated.id ? updated : { ...updated, id: `PAT-${Date.now()}` };
            if (updated.id) {
              const saved = await onUpdatePatient(patient);
              if (saved) setHistoryTarget(patient);
              else showToast("Could not save clinical records.");
              return saved;
            }
            const created = await onCreatePatient(patient);
            if (created) setHistoryTarget(created);
            else showToast("Could not save clinical records.");
            return Boolean(created);
          }}
          onPrescribe={(p) => {
            setHistoryTarget(null);
            setRxAllergies(p.medicalHistory.allergies);
            setRxTarget({
              id: "",
              date: TODAY_ISO,
              time: "12:00",
              patientName: p.name,
              patientPhone: p.phone,
              patientAge: p.age,
              patientGender: p.gender,
              doctorName: currentUserName,
              doctorSlug: "",
              visitType: "Follow-up",
              consultationMode: "In-Clinic (Offline)",
              status: "confirmed",
              paymentStatus: "paid",
              fee: 0,
            });
          }}
        />
      )}
    </div>
  );
}
