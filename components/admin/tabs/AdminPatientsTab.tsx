"use client";

import React, { useState, useMemo } from "react";
import {
  Appointment,
  MedicineInventoryItem,
  PathologySample,
  PatientRecord,
  PrescriptionRecord,
} from "../types";
import PatientHistoryModal from "../PatientHistoryModal";
import PrescriptionModal from "../PrescriptionModal";
import { useEntitlements } from "@/lib/entitlements-context";
import {
  IconUsers,
  IconArrowRight,
  IconSearch,
  IconFilter,
  IconPhone,
  IconMail,
  IconCalendar,
  IconTable,
  IconGrid,
  IconPlus,
  IconCross,
  IconCheck,
  IconPill,
  IconFileText,
} from "../AdminIcons";

interface AdminPatientsTabProps {
  patients: PatientRecord[];
  appointments: Appointment[];
  pathologySamples: PathologySample[];
  medicines: MedicineInventoryItem[];
  onAddPatient: (patient: PatientRecord) => Promise<boolean>;
  onUpdatePatient: (updated: PatientRecord) => Promise<boolean>;
  onSavePrescription: (prescription: PrescriptionRecord, options?: { sendWhatsApp?: boolean }) => Promise<false | { saved: true; emailSent: boolean; emailError?: string; whatsappSent?: boolean; whatsappError?: string }>;
}

const TODAY = new Date();

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value.replace(/\(.*?\)/g, "").trim());
  return isNaN(d.getTime()) ? null : d;
}

function formatReadableDate(value?: string) {
  if (!value) return "—";
  const d = parseDate(value);
  if (!d) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

type FollowUpState = "overdue" | "today" | "soon" | "upcoming";

function followUpInfo(value?: string): { state: FollowUpState; label: string; days: number } | null {
  const d = parseDate(value);
  if (!d) return null;
  const diff = Math.round((d.getTime() - TODAY.getTime()) / 86_400_000);
  if (diff < 0) return { state: "overdue", label: `Overdue by ${-diff} day${diff === -1 ? "" : "s"}`, days: diff };
  if (diff === 0) return { state: "today", label: "Due today", days: diff };
  if (diff <= 7) return { state: "soon", label: diff === 1 ? "Tomorrow" : `In ${diff} days`, days: diff };
  return { state: "upcoming", label: `In ${diff} days`, days: diff };
}

type FrequencyFilter = "all" | "repeat" | "first";
type FollowUpFilter = "all" | "any" | "due-week" | "overdue";
type SortValue = "latest" | "oldest" | "visits" | "balance" | "name" | "followup";

export default function AdminPatientsTab({
  patients,
  appointments,
  pathologySamples,
  medicines,
  onAddPatient,
  onUpdatePatient,
  onSavePrescription,
}: AdminPatientsTabProps) {
  const { hasFeature } = useEntitlements();
  const [search, setSearch] = useState("");
  const [frequencyFilter, setFrequencyFilter] = useState<FrequencyFilter>("all");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("all");
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>("all");
  const [sortBy, setSortBy] = useState<SortValue>("latest");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const [drawerPatient, setDrawerPatient] = useState<PatientRecord | null>(null);
  const [emrPatient, setEmrPatient] = useState<PatientRecord | null>(null);
  const [rxPatient, setRxPatient] = useState<PatientRecord | null>(null);
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newAge, setNewAge] = useState("");
  const [newGender, setNewGender] = useState<"Male" | "Female" | "Other" | "Not recorded">("Not recorded");
  const [newBloodGroup, setNewBloodGroup] = useState("");
  const [newAddress, setNewAddress] = useState("");

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2800);
  }

  const hasActiveFilters =
    search.trim() !== "" ||
    frequencyFilter !== "all" ||
    bloodGroupFilter !== "all" ||
    followUpFilter !== "all" ||
    sortBy !== "latest";

  function handleResetFilters() {
    setSearch("");
    setFrequencyFilter("all");
    setBloodGroupFilter("all");
    setFollowUpFilter("all");
    setSortBy("latest");
  }

  const filtered = useMemo(() => {
    let result = [...patients];
    const q = search.trim().toLowerCase();

    if (q) {
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q)
      );
    }

    if (frequencyFilter === "repeat") result = result.filter((p) => p.totalVisits > 1);
    else if (frequencyFilter === "first") result = result.filter((p) => p.totalVisits === 1);

    if (bloodGroupFilter !== "all") result = result.filter((p) => p.bloodGroup === bloodGroupFilter);

    if (followUpFilter !== "all") {
      result = result.filter((p) => {
        const f = followUpInfo(p.nextFollowUpDate);
        if (!f) return false;
        if (followUpFilter === "any") return true;
        if (followUpFilter === "overdue") return f.state === "overdue";
        return f.state === "today" || f.state === "soon"; // due-week
      });
    }

    const lastVisit = (p: PatientRecord) => parseDate(p.lastVisitDate)?.getTime() ?? 0;
    const followUpTime = (p: PatientRecord) =>
      parseDate(p.nextFollowUpDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;

    result.sort((a, b) => {
      switch (sortBy) {
        case "latest":
          return lastVisit(b) - lastVisit(a);
        case "oldest":
          return lastVisit(a) - lastVisit(b);
        case "visits":
          return b.totalVisits - a.totalVisits;
        case "balance":
          return b.outstandingBalance - a.outstandingBalance;
        case "name":
          return a.name.localeCompare(b.name);
        case "followup":
          return followUpTime(a) - followUpTime(b);
        default:
          return 0;
      }
    });

    return result;
  }, [patients, search, frequencyFilter, bloodGroupFilter, followUpFilter, sortBy]);

  async function handleCreatePatient(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || !newEmail.trim()) {
      showToast("Enter the patient's name, phone, and email.");
      return;
    }

    const newRecord: PatientRecord = {
      id: `PAT-${Date.now().toString().slice(-4)}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      email: newEmail.trim(),
      age: parseInt(newAge, 10) || 0,
      gender: newGender,
      bloodGroup: newBloodGroup,
      address: newAddress.trim(),
      lastVisitDate: "",
      totalVisits: 0,
      outstandingBalance: 0,
      vitalsHistory: [],
      medicalHistory: {
        allergies: [],
        chronicConditions: [],
        pastSurgeries: [],
        familyHistory: [],
        lifestyleHabits: [],
        currentMedications: [],
        bloodGroup: newBloodGroup,
      },
      visitNotes: [],
    };

    const saved = await onAddPatient(newRecord);
    if (!saved) {
      showToast("Could not save patient. Check the error message and try again.");
      return;
    }
    setShowAddPatientModal(false);
    showToast(`Patient profile created for ${newRecord.name}`);
    setNewName("");
    setNewPhone("");
    setNewEmail("");
    setNewAge("");
    setNewAddress("");
    setNewGender("Not recorded");
    setNewBloodGroup("");
  }

  return (
    <div className="tab-pane-fade">
      <style>{`
        .directory-toolbar-grid { grid-template-columns: 2fr 1.1fr 1.1fr 1.15fr 1.25fr; }
        @media (max-width: 1200px) { .directory-toolbar-grid { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 680px) { .directory-toolbar-grid { grid-template-columns: 1fr; } }
        .fu-cell { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
        .fu-cell strong { font-size: 13px; color: var(--primary-dark); }
        .fu-badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
        .fu-badge.overdue { background: #fee2e2; color: #b91c1c; }
        .fu-badge.today { background: #ffedd5; color: #c2410c; }
        .fu-badge.soon { background: #fef3c7; color: #92400e; }
        .fu-badge.upcoming { background: #e0f2fe; color: #0369a1; }
      `}</style>

      {/* Directory Page Heading */}
      <div className="directory-header-row">
        <div>
          <h3 className="section-title">Patient Directory &amp; Clinical Records</h3>
          <p className="section-subtitle">
            Manage comprehensive clinical consultation history, digital prescriptions, and patient records.
          </p>
        </div>

        <div className="appt-header-actions">
          {/* View Mode Toggle */}
          <div className="view-mode-toggle" role="group" aria-label="Switch view mode">
            <button
              type="button"
              className={`btn-view-toggle ${viewMode === "table" ? "active" : ""}`}
              onClick={() => setViewMode("table")}
              title="Tabular View (Recommended)"
            >
              <IconTable size={15} />
              <span>Table</span>
            </button>
            <button
              type="button"
              className={`btn-view-toggle ${viewMode === "cards" ? "active" : ""}`}
              onClick={() => setViewMode("cards")}
              title="Grid Cards View"
            >
              <IconGrid size={15} />
              <span>Cards</span>
            </button>
          </div>

          <button
            type="button"
            className="btn-admin-primary"
            title="Register a new patient"
            onClick={() => setShowAddPatientModal(true)}
          >
            <IconPlus />
            <span>Add New Patient</span>
          </button>
        </div>
      </div>

      {/* Search and Filters Toolbar Card */}
      <div className="directory-toolbar-card">
        <div className="directory-toolbar-grid">
          {/* 1. Live Search Input */}
          <div className="search-input-wrap">
            <span className="search-icon-box" aria-hidden="true">
              <IconSearch size={16} />
            </span>
            <input
              type="text"
              className="directory-search-input"
              placeholder="Search by name, phone, email or city..."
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
                <IconCross />
              </button>
            )}
          </div>

          {/* 2. Frequency Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <IconFilter size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={frequencyFilter}
              onChange={(e) => setFrequencyFilter(e.target.value as FrequencyFilter)}
            >
              <option value="all">All Patients ({patients.length})</option>
              <option value="repeat">Repeat Patients (2+ visits)</option>
              <option value="first">New Patients (1st visit)</option>
            </select>
          </div>

          {/* 3. Blood Group Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <IconFilter size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={bloodGroupFilter}
              onChange={(e) => setBloodGroupFilter(e.target.value)}
            >
              <option value="all">All Blood Groups</option>
              <option value="A+">A+</option>
              <option value="B+">B+</option>
              <option value="O+">O+</option>
              <option value="AB+">AB+</option>
              <option value="O-">O-</option>
            </select>
          </div>

          {/* 4. Follow-up Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <IconCalendar size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={followUpFilter}
              onChange={(e) => setFollowUpFilter(e.target.value as FollowUpFilter)}
            >
              <option value="all">Follow-up: Any</option>
              <option value="any">Has a follow-up date</option>
              <option value="due-week">Due in the next 7 days</option>
              <option value="overdue">Overdue follow-ups</option>
            </select>
          </div>

          {/* 5. Sort Order */}
          <div className="filter-select-wrap">
            <select
              className="directory-filter-select sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortValue)}
            >
              <option value="latest">Sort: Latest Visit First</option>
              <option value="oldest">Sort: Oldest Visit First</option>
              <option value="visits">Sort: Most Consultations</option>
              {hasFeature("payments_billing") && <option value="balance">Sort: Highest Balance</option>}
              <option value="name">Sort: Name (A to Z)</option>
              <option value="followup">Sort: Follow-up Date (nearest)</option>
            </select>
          </div>
        </div>

        {/* Results Counter & Reset Action */}
        <div className="directory-results-row">
          <div className="results-count-text">
            Showing <strong>{filtered.length}</strong> of <strong>{patients.length}</strong> registered patient
            {patients.length === 1 ? "" : "s"}
          </div>

          {hasActiveFilters && (
            <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
              <IconCross />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      </div>

      {toastMessage && (
        <div
          style={{
            padding: "10px 16px",
            background: "#ECFDF5",
            color: "#065F46",
            borderRadius: "10px",
            border: "1px solid #A7F3D0",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13.5px",
          }}
        >
          <IconCheck size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Patient Directory Content */}
      {patients.length === 0 ? (
        <div className="admin-table-card">
          <div className="admin-empty-state">
            <div className="admin-empty-icon">
              <IconUsers size={28} />
            </div>
            <h4>No Registered Patients Yet</h4>
            <p>
              Patient profiles are automatically generated and linked by phone/email as soon as appointments are booked.
            </p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="admin-table-card">
          <div className="admin-empty-state">
            <div className="admin-empty-icon">
              <IconSearch size={28} />
            </div>
            <h4>No Matching Patients Found</h4>
            <p>
              {search.trim()
                ? <>No patient records match your current search &quot;{search}&quot; or selected filters.</>
                : "No patient records match your selected filters."}
            </p>
            <button type="button" className="btn-empty-reset" onClick={handleResetFilters}>
              Clear Search &amp; Show All Patients
            </button>
          </div>
        </div>
      ) : viewMode === "table" ? (
        /* 1. Tabular View (Default) */
        <div className="admin-table-card">
          <div className="table-responsive">
            <table className="admin-table patients-directory-table">
              <thead>
                <tr>
                  <th style={{ minWidth: "220px" }}>Patient</th>
                  <th style={{ minWidth: "220px" }}>Contact Details</th>
                  <th style={{ minWidth: "140px" }}>Consultations</th>
                  <th style={{ minWidth: "160px" }}>Latest Consultation</th>
                  <th style={{ minWidth: "150px" }}>Next Follow-up</th>
                  {hasFeature("payments_billing") && <th style={{ minWidth: "130px" }}>Balance</th>}
                  <th style={{ minWidth: "150px", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((patient) => {
                  const followUp = followUpInfo(patient.nextFollowUpDate);

                  return (
                    <tr
                      key={patient.id}
                      className="patient-table-row"
                      onClick={() => setDrawerPatient(patient)}
                      title="Click row to open patient profile summary"
                    >
                      {/* Patient Avatar & Name */}
                      <td>
                        <div className="patient-cell-profile">
                          <div className="patient-avatar-circle small-avatar">
                            {patient.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="patient-profile-info">
                            <strong className="patient-name-link">{patient.name}</strong>
                            <div className="patient-meta-row">
                              <span className="patient-age-badge">
                                {patient.age ? `Age ${patient.age}` : "Age —"}
                              </span>
                              {patient.totalVisits > 1 && (
                                <span className="patient-repeat-badge">Repeat</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td>
                        <div className="patient-cell-contact">
                          <div className="contact-item">
                            <IconPhone size={12} />
                            <span>{patient.phone}</span>
                          </div>
                          <div className="contact-item email-item" title={patient.email}>
                            <IconMail size={12} />
                            <span className="truncate-text">{patient.email}</span>
                          </div>
                        </div>
                      </td>

                      {/* Total Consultations */}
                      <td>
                        <div className="patient-cell-visits">
                          <span className="visits-count-pill">
                            {patient.totalVisits} Visit{patient.totalVisits === 1 ? "" : "s"}
                          </span>
                        </div>
                      </td>

                      {/* Latest Consultation */}
                      <td>
                        {patient.lastVisitDate ? (
                          <div className="patient-cell-latest">
                            <div className="latest-datetime">
                              <strong>{formatReadableDate(patient.lastVisitDate)}</strong>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      {/* Next Follow-up */}
                      <td>
                        {patient.nextFollowUpDate ? (
                          <div className="fu-cell">
                            <strong>{formatReadableDate(patient.nextFollowUpDate)}</strong>
                            {followUp && <span className={`fu-badge ${followUp.state}`}>{followUp.label}</span>}
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      {/* Balance */}
                      {hasFeature("payments_billing") && <td>
                        <div className="patient-cell-financial">
                          <strong className="spend-amount">
                            ₹{patient.outstandingBalance.toLocaleString("en-IN")}
                          </strong>
                          <span className="paid-count-label">
                            {patient.outstandingBalance > 0 ? "outstanding" : "no dues"}
                          </span>
                        </div>
                      </td>}

                      {/* Actions Column */}
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn-table-history"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEmrPatient(patient);
                          }}
                          title="Open patient details and consultation history"
                        >
                          <IconFileText size={13} />
                          <span>View Records</span>
                          <IconArrowRight />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 2. Grid Cards View */
        <div className="patients-grid">
          {filtered.map((patient) => {
            const followUp = followUpInfo(patient.nextFollowUpDate);

            return (
              <div
                key={patient.id}
                className="patient-card"
                onClick={() => setDrawerPatient(patient)}
              >
                <div className="patient-card-header">
                  <div className="patient-avatar-circle">{patient.name.slice(0, 2).toUpperCase()}</div>
                  <div className="patient-header-details">
                    <h4 className="patient-card-name">{patient.name}</h4>
                    <span className="patient-card-age">Age: {patient.age || "—"}</span>
                  </div>
                </div>

                <div className="patient-card-body">
                  <div className="card-detail-item">
                    <span>Phone:</span>
                    <strong>{patient.phone}</strong>
                  </div>
                  <div className="card-detail-item">
                    <span>Email:</span>
                    <strong className="truncate-text">{patient.email}</strong>
                  </div>
                  <div className="card-detail-item">
                    <span>Total Consultations:</span>
                    <strong className="visits-highlight">{patient.totalVisits} Visits</strong>
                  </div>
                  {hasFeature("payments_billing") && <div className="card-detail-item">
                    <span>Balance:</span>
                    <strong className="highlight-green">₹{patient.outstandingBalance.toLocaleString("en-IN")}</strong>
                  </div>}
                  <div className="card-detail-item">
                    <span>Latest Visit:</span>
                    <span>{formatReadableDate(patient.lastVisitDate)}</span>
                  </div>
                  <div className="card-detail-item">
                    <span>Next Follow-up:</span>
                    {patient.nextFollowUpDate ? (
                      <span className="fu-cell">
                        <strong>{formatReadableDate(patient.nextFollowUpDate)}</strong>
                        {followUp && <span className={`fu-badge ${followUp.state}`}>{followUp.label}</span>}
                      </span>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                </div>

                <div className="patient-card-footer">
                  <button
                    type="button"
                    className="btn-view-history"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEmrPatient(patient);
                    }}
                  >
                    <IconFileText size={13} />
                    <span>View Records &amp; Rx Notes</span>
                    <IconArrowRight />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Patient Profile Drawer */}
      {drawerPatient && (
        <div className="drawer-backdrop" role="presentation" onClick={() => setDrawerPatient(null)}>
          <aside
            className="patient-drawer"
            role="dialog"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "420px", maxWidth: "90vw" }}
          >
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Patient Profile Summary
                </span>
                <h2 style={{ fontSize: "18px", margin: "2px 0 0" }}>{drawerPatient.name}</h2>
              </div>
              <button type="button" onClick={() => setDrawerPatient(null)}>
                <IconCross size={18} />
              </button>
            </div>

            <div style={{ padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "18px" }}>
                <div
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "16px",
                    background: "var(--primary)",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "20px",
                    fontWeight: 800,
                  }}
                >
                  {drawerPatient.name.split(" ").map((n) => n[0]).join("")}
                </div>
                <div>
                  <strong style={{ fontSize: "16px", color: "var(--primary-dark)" }}>{drawerPatient.name}</strong>
                  <div style={{ fontSize: "13px", color: "var(--muted)", marginTop: "2px" }}>
                    {drawerPatient.age} Yrs · {drawerPatient.gender} · Blood: <strong>{drawerPatient.bloodGroup}</strong>
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--primary)", marginTop: "2px" }}>
                    📞 {drawerPatient.phone}
                  </div>
                </div>
              </div>

              {hasFeature("emr_history") && <div className="clinic-status-box" style={{ marginBottom: 18 }}>
                <h4>Active Allergies</h4>
                {drawerPatient.medicalHistory.allergies.length > 0 ? (
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: 6 }}>
                    {drawerPatient.medicalHistory.allergies.map((all) => (
                      <span key={all} style={{ fontSize: "11.5px", background: "#FFF1F2", color: "#E11D48", padding: "3px 8px", borderRadius: "6px", fontWeight: 700 }}>
                        {all}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>No known drug allergies.</span>
                )}
              </div>}

              {(hasFeature("emr_vitals") || hasFeature("emr_history") || hasFeature("emr_visit_notes") || hasFeature("pathology_workflow") || hasFeature("prescriptions_rx")) && <div style={{ display: "grid", gridTemplateColumns: hasFeature("prescriptions_rx") && (hasFeature("emr_vitals") || hasFeature("emr_history") || hasFeature("emr_visit_notes") || hasFeature("pathology_workflow")) ? "1fr 1fr" : "1fr", gap: "10px" }}>
                {(hasFeature("emr_vitals") || hasFeature("emr_history") || hasFeature("emr_visit_notes") || hasFeature("pathology_workflow")) && <button
                  type="button"
                  className="btn-quick-leave"
                  style={{ justifyContent: "center" }}
                  onClick={() => {
                    setDrawerPatient(null);
                    setEmrPatient(drawerPatient);
                  }}
                >
                  Open Full EMR
                </button>}
                {hasFeature("prescriptions_rx") && <button
                  type="button"
                  className="btn-reload"
                  style={{ justifyContent: "center" }}
                  onClick={() => {
                    setDrawerPatient(null);
                    setRxPatient(drawerPatient);
                  }}
                >
                  <IconPill size={13} />
                  <span>Write Rx</span>
                </button>}
              </div>}
            </div>
          </aside>
        </div>
      )}

      {/* Add Patient Modal */}
      {showAddPatientModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "560px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Registration Desk
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>Register New Patient</h2>
              </div>
              <button type="button" onClick={() => setShowAddPatientModal(false)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePatient} style={{ padding: "20px 24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Full Name *</label>
                  <input className="input" placeholder="Enter patient name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Mobile Phone *</label>
                  <input className="input" placeholder="10-digit mobile" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} required />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Age</label>
                  <input className="input" type="number" value={newAge} onChange={(e) => setNewAge(e.target.value)} />
                </div>
                <div className="field">
                  <label>Gender</label>
                  <select className="select" value={newGender} onChange={(e) => setNewGender(e.target.value as "Male" | "Female" | "Other" | "Not recorded")}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Not recorded">Not recorded</option>
                  </select>
                </div>
                <div className="field">
                  <label>Blood Group</label>
                  <select className="select" value={newBloodGroup} onChange={(e) => setNewBloodGroup(e.target.value)}>
                    <option value="">Not recorded</option>
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                  </select>
                </div>
              </div>

              <div className="field" style={{ marginBottom: "14px" }}>
                <label>Email Address *</label>
                <input className="input" type="email" placeholder="patient@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Residential Address / City</label>
                <input className="input" placeholder="Enter address" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddPatientModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--secondary)", color: "#fff", border: "none" }}>
                  Save &amp; Register Patient
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {emrPatient && (
        <PatientHistoryModal
          patient={emrPatient}
          appointments={appointments}
          pathologySamples={pathologySamples}
          onClose={() => setEmrPatient(null)}
          onUpdatePatient={async (upd) => {
            const saved = await onUpdatePatient(upd);
            if (saved) {
              setEmrPatient(upd);
              showToast("Clinical records updated");
            } else {
              showToast("Could not save clinical records.");
            }
            return saved;
          }}
          onPrescribe={(p) => {
            setEmrPatient(null);
            setRxPatient(p);
          }}
        />
      )}

      {rxPatient && (
        <PrescriptionModal
          medicineOptions={medicines}
          latestVitals={rxPatient.vitalsHistory[0]}
          patientAllergies={rxPatient.medicalHistory.allergies}
          patientName={rxPatient.name}
          patientPhone={rxPatient.phone}
          patientEmail={rxPatient.email}
          patientAge={rxPatient.age}
          patientGender={rxPatient.gender}
          onClose={() => setRxPatient(null)}
          onSave={async (rx, options) => {
            const result = await onSavePrescription(rx, options);
            if (result && (options?.sendWhatsApp ? result.whatsappSent : result.emailSent)) {
              setRxPatient(null);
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
    </div>
  );
}
