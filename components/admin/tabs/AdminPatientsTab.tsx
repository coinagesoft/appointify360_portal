"use client";

import React, { useState, useMemo } from "react";
import { PatientRecord } from "../types";
import PatientHistoryModal from "../PatientHistoryModal";
import PrescriptionModal from "../PrescriptionModal";
import {
  IconPlus,
  IconCross,
  IconCheck,
  IconPill,
  IconFileText,
} from "../AdminIcons";

interface AdminPatientsTabProps {
  patients: PatientRecord[];
  onAddPatient: (patient: PatientRecord) => void;
  onUpdatePatient: (updated: PatientRecord) => void;
}

export default function AdminPatientsTab({
  patients,
  onAddPatient,
  onUpdatePatient,
}: AdminPatientsTabProps) {
  const [search, setSearch] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("all");

  const [drawerPatient, setDrawerPatient] = useState<PatientRecord | null>(null);
  const [emrPatient, setEmrPatient] = useState<PatientRecord | null>(null);
  const [rxPatient, setRxPatient] = useState<PatientRecord | null>(null);
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newAge, setNewAge] = useState("30");
  const [newGender, setNewGender] = useState<"Male" | "Female" | "Other">("Male");
  const [newBloodGroup, setNewBloodGroup] = useState("O+");
  const [newAddress, setNewAddress] = useState("");

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2800);
  }

  const filtered = useMemo(() => {
    return patients.filter((p) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (bloodGroupFilter !== "all" && p.bloodGroup !== bloodGroupFilter) {
        return false;
      }
      return true;
    });
  }, [patients, search, bloodGroupFilter]);

  function handleCreatePatient(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;

    const newRecord: PatientRecord = {
      id: `PAT-${Date.now().toString().slice(-4)}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      email: newEmail.trim() || `${newName.toLowerCase().replace(/\s+/g, ".")}@example.com`,
      age: parseInt(newAge, 10) || 30,
      gender: newGender,
      bloodGroup: newBloodGroup,
      address: newAddress.trim() || "Pune, Maharashtra",
      lastVisitDate: "27 Nov 2026 (New)",
      totalVisits: 1,
      outstandingBalance: 0,
      vitalsHistory: [
        {
          id: `VIT-${Date.now()}`,
          date: "27 Nov 2026",
          bpSystolic: 120,
          bpDiastolic: 80,
          pulse: 72,
          temperature: 98.6,
          spO2: 99,
          respiratoryRate: 16,
          weightKg: 68,
          heightCm: 170,
          bmi: 23.5,
          recordedBy: "Receptionist Desk",
        },
      ],
      medicalHistory: {
        allergies: [],
        chronicConditions: [],
        pastSurgeries: [],
        familyHistory: [],
        lifestyleHabits: ["Non-smoker"],
        currentMedications: [],
        bloodGroup: newBloodGroup,
      },
      visitNotes: [],
    };

    onAddPatient(newRecord);
    setShowAddPatientModal(false);
    showToast(`Patient profile created for ${newRecord.name}`);
    setNewName("");
    setNewPhone("");
    setNewEmail("");
    setNewAddress("");
  }

  return (
    <div className="tab-pane-fade">
      {/* Header Row */}
      <div className="directory-header-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <h3 className="section-title">Patients Directory</h3>
          <p className="section-subtitle">
            Search patient profiles, inspect clinical EMR history, and manage follow-up schedules.
          </p>
        </div>

        <button
          type="button"
          className="btn-quick-leave"
          onClick={() => setShowAddPatientModal(true)}
        >
          <IconPlus size={15} />
          <span>Add New Patient</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="table-controls-bar">
        <div className="search-box-wrap">
          <input
            className="admin-search-input"
            placeholder="Search patient by name, mobile, email, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="admin-select"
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

      {/* Patients Table Card */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <h4 className="widget-title" style={{ margin: 0, fontSize: 16 }}>
            Registered Patients ({filtered.length})
          </h4>
          <span className="results-total-sub">Click patient name or EMR button to inspect vitals &amp; history</span>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Age / Gender</th>
                <th>Blood</th>
                <th>Contact</th>
                <th>Last Visit</th>
                <th>Visits</th>
                <th>Balance</th>
                <th>Follow-up</th>
                <th className="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((patient) => (
                <tr key={patient.id}>
                  <td>
                    <div className="cell-patient">
                      <button
                        type="button"
                        className="patient-name-link"
                        onClick={() => setEmrPatient(patient)}
                      >
                        {patient.name}
                      </button>
                      <span className="patient-meta">{patient.address}</span>
                    </div>
                  </td>
                  <td>{patient.age} yrs &bull; {patient.gender}</td>
                  <td>
                    <span className="reason-pill" style={{ background: "#FFF1F2", color: "#E11D48" }}>
                      {patient.bloodGroup || "O+"}
                    </span>
                  </td>
                  <td>
                    <div className="cell-patient">
                      <strong>{patient.phone}</strong>
                      <span className="patient-email">{patient.email}</span>
                    </div>
                  </td>
                  <td>{patient.lastVisitDate}</td>
                  <td><strong>{patient.totalVisits}</strong></td>
                  <td>
                    <span className={`payment-pill ${patient.outstandingBalance > 0 ? "pill-pending" : "pill-paid"}`}>
                      ₹{patient.outstandingBalance}
                    </span>
                  </td>
                  <td>
                    {patient.nextFollowUpDate ? (
                      <span className="reason-pill">{patient.nextFollowUpDate}</span>
                    ) : (
                      <span style={{ color: "var(--muted)" }}>—</span>
                    )}
                  </td>
                  <td>
                    <div className="cell-actions-wrap">
                      <button
                        type="button"
                        className="action-pill action-pill-rx"
                        onClick={() => setRxPatient(patient)}
                      >
                        <IconPill size={13} />
                        <span>Rx</span>
                      </button>
                      <button
                        type="button"
                        className="action-pill action-pill-notes"
                        onClick={() => setEmrPatient(patient)}
                      >
                        <IconFileText size={13} />
                        <span>EMR</span>
                      </button>
                      <button
                        type="button"
                        className="btn-reload"
                        style={{ padding: "5px 10px", fontSize: 12 }}
                        onClick={() => setDrawerPatient(patient)}
                      >
                        Details
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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
                  <strong style={{ fontSize: "16px", color: "var(--primary-dark)" }}>
                    {drawerPatient.name}
                  </strong>
                  <div style={{ fontSize: "13px", color: "var(--muted)", marginTop: "2px" }}>
                    {drawerPatient.age} Yrs · {drawerPatient.gender} · Blood: <strong>{drawerPatient.bloodGroup}</strong>
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--primary)", marginTop: "2px" }}>
                    📞 {drawerPatient.phone}
                  </div>
                </div>
              </div>

              <div className="clinic-status-box" style={{ marginBottom: 18 }}>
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
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <button
                  type="button"
                  className="btn-quick-leave"
                  style={{ justifyContent: "center" }}
                  onClick={() => {
                    setDrawerPatient(null);
                    setEmrPatient(drawerPatient);
                  }}
                >
                  Open Full EMR
                </button>
                <button
                  type="button"
                  className="btn-reload"
                  style={{ justifyContent: "center" }}
                  onClick={() => {
                    setDrawerPatient(null);
                    setRxPatient(drawerPatient);
                  }}
                >
                  Write Rx
                </button>
              </div>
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
                  <input className="input" placeholder="e.g. Ramesh Kadam" value={newName} onChange={(e) => setNewName(e.target.value)} required />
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
                  <select className="select" value={newGender} onChange={(e) => setNewGender(e.target.value as any)}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="field">
                  <label>Blood Group</label>
                  <select className="select" value={newBloodGroup} onChange={(e) => setNewBloodGroup(e.target.value)}>
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                  </select>
                </div>
              </div>

              <div className="field" style={{ marginBottom: "14px" }}>
                <label>Email Address</label>
                <input className="input" placeholder="patient@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Residential Address / City</label>
                <input className="input" placeholder="e.g. Shivajinagar, Pune" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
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
          onClose={() => setEmrPatient(null)}
          onUpdatePatient={(upd) => {
            onUpdatePatient(upd);
            setEmrPatient(upd);
            showToast("Clinical records updated");
          }}
          onPrescribe={(p) => {
            setEmrPatient(null);
            setRxPatient(p);
          }}
        />
      )}

      {rxPatient && (
        <PrescriptionModal
          patientName={rxPatient.name}
          patientPhone={rxPatient.phone}
          patientAge={rxPatient.age}
          patientGender={rxPatient.gender}
          onClose={() => setRxPatient(null)}
          onSave={(rx) => {
            setRxPatient(null);
            showToast(`Prescription saved and sent for ${rx.patientName}`);
          }}
        />
      )}
    </div>
  );
}
