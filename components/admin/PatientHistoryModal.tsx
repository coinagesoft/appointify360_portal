"use client";

import React, { useState } from "react";
import { PatientRecord, VitalsRecord, VisitNote } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import UpgradeBanner from "./UpgradeBanner";
import {
  IconCross,
  IconUsers,
  IconClock,
  IconCalendar,
  IconPlus,
  IconCheck,
  IconFileText,
  IconMicroscope,
} from "./AdminIcons";

interface PatientHistoryModalProps {
  patient: PatientRecord;
  onClose: () => void;
  onUpdatePatient?: (updated: PatientRecord) => void;
  onPrescribe?: (patient: PatientRecord) => void;
}

export default function PatientHistoryModal({
  patient,
  onClose,
  onUpdatePatient,
  onPrescribe,
}: PatientHistoryModalProps) {
  const { plan, canAccess, doctorName } = useEntitlements();
  const [activeTab, setActiveTab] = useState<"vitals" | "history" | "notes" | "visits" | "pathology">("vitals");

  // Vitals entry form state
  const [showAddVitals, setShowAddVitals] = useState(false);
  const [bpSys, setBpSys] = useState("120");
  const [bpDia, setBpDia] = useState("80");
  const [pulse, setPulse] = useState("72");
  const [temp, setTemp] = useState("98.6");
  const [spO2, setSpO2] = useState("99");
  const [weight, setWeight] = useState("70");
  const [height, setHeight] = useState("172");
  const [sugar, setSugar] = useState("105");

  // Visit Note entry form state
  const [showAddNote, setShowAddNote] = useState(false);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [findings, setFindings] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");

  const latestVitals = patient.vitalsHistory[0];

  function handleSaveVitals(e: React.FormEvent) {
    e.preventDefault();
    const w = parseFloat(weight) || 70;
    const h = (parseFloat(height) || 170) / 100;
    const computedBmi = parseFloat((w / (h * h)).toFixed(1));

    const newVit: VitalsRecord = {
      id: `VIT-${Date.now()}`,
      date: "27 Nov 2026 (Just now)",
      bpSystolic: parseInt(bpSys, 10) || 120,
      bpDiastolic: parseInt(bpDia, 10) || 80,
      pulse: parseInt(pulse, 10) || 72,
      temperature: parseFloat(temp) || 98.6,
      spO2: parseInt(spO2, 10) || 99,
      respiratoryRate: 16,
      weightKg: w,
      heightCm: parseFloat(height) || 172,
      bmi: computedBmi,
      bloodSugarMgDl: sugar ? parseInt(sugar, 10) : undefined,
      recordedBy: doctorName,
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      vitalsHistory: [newVit, ...patient.vitalsHistory],
    };

    if (onUpdatePatient) onUpdatePatient(updatedPatient);
    setShowAddVitals(false);
  }

  function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!chiefComplaint.trim() || !diagnosis.trim()) return;

    const newNote: VisitNote = {
      id: `VN-${Date.now()}`,
      date: "27 Nov 2026",
      doctorName,
      chiefComplaint: chiefComplaint.trim(),
      clinicalFindings: findings.trim() || "Normal systemic examination.",
      differentialDiagnosis: diagnosis.trim(),
      treatmentPlan: treatment.trim() || "Prescription issued. Follow up in 7 days.",
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      visitNotes: [newNote, ...patient.visitNotes],
    };

    if (onUpdatePatient) onUpdatePatient(updatedPatient);
    setShowAddNote(false);
    setChiefComplaint("");
    setFindings("");
    setDiagnosis("");
    setTreatment("");
  }

  const isFullPlan = canAccess("emrVitals");

  return (
    <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
      <section
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Patient clinical history"
        style={{ maxWidth: "900px", width: "95%", maxHeight: "92vh", overflowY: "auto" }}
      >
        {/* Header */}
        <div className="modal-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #EEF0FF 0%, #D8DCFA 100%)",
                color: "var(--primary)",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: "17px",
              }}
            >
              {patient.name.split(" ").map((n) => n[0]).join("")}
            </div>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                Electronic Medical Record (EMR)
              </span>
              <h2 style={{ margin: "2px 0 0", fontSize: "20px" }}>{patient.name}</h2>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {onPrescribe && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "12.5px", color: "var(--primary)", borderColor: "var(--primary)" }}
                onClick={() => {
                  onClose();
                  onPrescribe(patient);
                }}
              >
                <span>℞ Prescribe</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)" }}
            >
              <IconCross size={18} />
            </button>
          </div>
        </div>

        {/* Upgrade Banner for Solo & Multi plans */}
        {!isFullPlan && (
          <div style={{ padding: "0 24px" }}>
            <UpgradeBanner
              featureName="Full EMR & Clinical Records"
              requiredPlan="Full"
              description="Complete Vitals tracking, Chronic Medical History, Allergy Alerts, and Clinical Visit Notes are unlocked in the Full Plan."
            />
          </div>
        )}

        {/* Patient Profile Ribbon */}
        <div
          style={{
            padding: "14px 24px",
            background: "#FAFBFF",
            borderBottom: "1px solid #E2E5F8",
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: "10px",
            fontSize: "12.5px",
          }}
        >
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Age / Gender</span>
            <strong>{patient.age} Yrs · {patient.gender}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Blood Group</span>
            <strong style={{ color: "#E11D48" }}>{patient.bloodGroup || "O+"}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Contact Phone</span>
            <strong>{patient.phone}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Total Consultations</span>
            <strong>{patient.totalVisits} Visits</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Account Balance</span>
            <strong style={{ color: patient.outstandingBalance > 0 ? "var(--cta)" : "#059669" }}>
              {patient.outstandingBalance > 0 ? `₹${patient.outstandingBalance} Due` : "Cleared"}
            </strong>
          </div>
        </div>

        {/* Allergy Warning Banner if Allergies present */}
        {patient.medicalHistory.allergies.length > 0 && (
          <div
            style={{
              padding: "10px 24px",
              background: "#FFF1F2",
              borderBottom: "1px solid #FECDD3",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "12.5px",
              color: "#9F1239",
            }}
          >
            <span style={{ fontWeight: 800 }}>⚠️ Active Drug & Food Allergies:</span>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {patient.medicalHistory.allergies.map((all) => (
                <span
                  key={all}
                  style={{
                    background: "#FFE4E6",
                    border: "1px solid #FDA4AF",
                    padding: "2px 8px",
                    borderRadius: "6px",
                    fontWeight: 700,
                  }}
                >
                  {all}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            borderBottom: "1px solid #E2E5F8",
            padding: "0 24px",
            background: "#ffffff",
          }}
        >
          {[
            { id: "vitals", label: "Vitals & Biometrics", count: patient.vitalsHistory.length },
            { id: "history", label: "Medical History", count: null },
            { id: "notes", label: "Clinical Visit Notes", count: patient.visitNotes.length },
            { id: "visits", label: "Past Visits Timeline", count: patient.totalVisits },
            { id: "pathology", label: "Lab & Pathology", count: 2 },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              style={{
                padding: "12px 14px",
                border: "none",
                background: "transparent",
                borderBottom: activeTab === tab.id ? "3px solid var(--secondary)" : "3px solid transparent",
                color: activeTab === tab.id ? "var(--primary-dark)" : "var(--muted)",
                fontWeight: activeTab === tab.id ? 700 : 600,
                fontSize: "13px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() => setActiveTab(tab.id as any)}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  style={{
                    fontSize: "10px",
                    padding: "1px 6px",
                    borderRadius: "10px",
                    background: activeTab === tab.id ? "#EEF0FF" : "#F3F4FF",
                    color: activeTab === tab.id ? "var(--primary)" : "var(--muted)",
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Contents */}
        <div style={{ padding: "20px 24px" }}>
          {/* 1. VITALS */}
          {activeTab === "vitals" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <div>
                  <h3 style={{ fontSize: "16px", color: "var(--primary-dark)", margin: 0 }}>
                    Vitals & Physiological Metrics
                  </h3>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                    Normal ranges: BP 120/80 mmHg · Pulse 60-100 bpm · SpO2 95-100% · Temp 98.6°F
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ background: "var(--primary)", color: "#fff", fontSize: "12.5px" }}
                  onClick={() => setShowAddVitals(!showAddVitals)}
                >
                  <IconPlus size={14} />
                  <span>{showAddVitals ? "Cancel" : "+ Record Vitals"}</span>
                </button>
              </div>

              {/* Add Vitals Inline Form */}
              {showAddVitals && (
                <form
                  onSubmit={handleSaveVitals}
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#F8F9FF",
                    border: "1px solid #D8DCFA",
                    marginBottom: "20px",
                  }}
                >
                  <h4 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--primary-dark)" }}>
                    Record New Vitals Entry
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "12px" }}>
                    <div className="field">
                      <label>BP Systolic (mmHg)</label>
                      <input className="input" type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>BP Diastolic (mmHg)</label>
                      <input className="input" type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Pulse (bpm)</label>
                      <input className="input" type="number" value={pulse} onChange={(e) => setPulse(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Temperature (°F)</label>
                      <input className="input" type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} required />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "14px" }}>
                    <div className="field">
                      <label>SpO2 Oxygen (%)</label>
                      <input className="input" type="number" value={spO2} onChange={(e) => setSpO2(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Weight (kg)</label>
                      <input className="input" type="number" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Height (cm)</label>
                      <input className="input" type="number" value={height} onChange={(e) => setHeight(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Blood Sugar (mg/dL)</label>
                      <input className="input" type="number" value={sugar} onChange={(e) => setSugar(e.target.value)} />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddVitals(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: "var(--secondary)", color: "#fff" }}>
                      Save Vitals
                    </button>
                  </div>
                </form>
              )}

              {/* Vitals Cards Grid */}
              {latestVitals && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "20px" }}>
                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Blood Pressure</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.bpSystolic}/{latestVitals.bpDiastolic}
                    </strong>
                    <span style={{ fontSize: "11px", color: latestVitals.bpSystolic > 130 ? "var(--cta)" : "#059669", fontWeight: 700 }}>
                      {latestVitals.bpSystolic > 130 ? "Stage 1 HTN" : "Normal BP"}
                    </span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Pulse Rate</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.pulse} <small style={{ fontSize: "12px" }}>bpm</small>
                    </strong>
                    <span style={{ fontSize: "11px", color: "#059669", fontWeight: 700 }}>Normal Rhythm</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>SpO2 Oxygen</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.spO2}%
                    </strong>
                    <span style={{ fontSize: "11px", color: "#059669", fontWeight: 700 }}>Optimal Saturation</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Body Mass Index</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.bmi} <small style={{ fontSize: "12px" }}>kg/m²</small>
                    </strong>
                    <span style={{ fontSize: "11px", color: latestVitals.bmi > 25 ? "#D97706" : "#059669", fontWeight: 700 }}>
                      {latestVitals.bmi > 25 ? "Overweight" : "Normal Weight"}
                    </span>
                  </div>
                </div>
              )}

              {/* Historical Vitals Table */}
              <div className="table-wrap">
                <table className="dashboard-table" style={{ width: "100%", fontSize: "12.5px" }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>BP</th>
                      <th>Pulse</th>
                      <th>Temp</th>
                      <th>SpO2</th>
                      <th>Weight</th>
                      <th>BMI</th>
                      <th>Blood Sugar</th>
                      <th>Recorded By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patient.vitalsHistory.map((v) => (
                      <tr key={v.id}>
                        <td><strong>{v.date}</strong></td>
                        <td>{v.bpSystolic}/{v.bpDiastolic} mmHg</td>
                        <td>{v.pulse} bpm</td>
                        <td>{v.temperature}°F</td>
                        <td>{v.spO2}%</td>
                        <td>{v.weightKg} kg</td>
                        <td>{v.bmi}</td>
                        <td>{v.bloodSugarMgDl ? `${v.bloodSugarMgDl} mg/dL` : "—"}</td>
                        <td style={{ color: "var(--muted)" }}>{v.recordedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. MEDICAL HISTORY */}
          {activeTab === "history" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px" }}>
                <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--primary-dark)" }}>
                  🩺 Chronic Conditions & Comorbidities
                </h4>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "var(--ink)" }}>
                  {patient.medicalHistory.chronicConditions.map((c) => (
                    <li key={c} style={{ marginBottom: "6px" }}>{c}</li>
                  ))}
                </ul>
              </div>

              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px" }}>
                <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--primary-dark)" }}>
                  💊 Current Ongoing Medications
                </h4>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "var(--ink)" }}>
                  {patient.medicalHistory.currentMedications.map((m) => (
                    <li key={m} style={{ marginBottom: "6px" }}>{m}</li>
                  ))}
                </ul>
              </div>

              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px" }}>
                <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--primary-dark)" }}>
                  🏥 Past Surgical History
                </h4>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "var(--ink)" }}>
                  {patient.medicalHistory.pastSurgeries.map((s) => (
                    <li key={s} style={{ marginBottom: "6px" }}>{s}</li>
                  ))}
                </ul>
              </div>

              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px" }}>
                <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--primary-dark)" }}>
                  🧬 Family Medical History & Lifestyle
                </h4>
                <div style={{ fontSize: "13px", color: "var(--ink)" }}>
                  <div style={{ marginBottom: "8px" }}>
                    <strong>Family: </strong>
                    {patient.medicalHistory.familyHistory.join(" · ")}
                  </div>
                  <div>
                    <strong>Lifestyle: </strong>
                    {patient.medicalHistory.lifestyleHabits.join(" · ")}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. VISIT NOTES */}
          {activeTab === "notes" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <h3 style={{ fontSize: "16px", color: "var(--primary-dark)", margin: 0 }}>
                  Doctor Clinical Consultation Notes
                </h3>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ background: "var(--primary)", color: "#fff", fontSize: "12.5px" }}
                  onClick={() => setShowAddNote(!showAddNote)}
                >
                  <IconPlus size={14} />
                  <span>{showAddNote ? "Cancel" : "+ New Clinical Note"}</span>
                </button>
              </div>

              {showAddNote && (
                <form
                  onSubmit={handleSaveNote}
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#F8F9FF",
                    border: "1px solid #D8DCFA",
                    marginBottom: "20px",
                  }}
                >
                  <div className="field" style={{ marginBottom: "10px" }}>
                    <label>Chief Complaints *</label>
                    <input className="input" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} required />
                  </div>
                  <div className="field" style={{ marginBottom: "10px" }}>
                    <label>Clinical Examination & Findings</label>
                    <textarea className="input" rows={2} style={{ height: "auto" }} value={findings} onChange={(e) => setFindings(e.target.value)} />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div className="field">
                      <label>Diagnosis *</label>
                      <input className="input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Treatment Plan</label>
                      <input className="input" value={treatment} onChange={(e) => setTreatment(e.target.value)} />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddNote(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: "var(--secondary)", color: "#fff" }}>
                      Save Clinical Note
                    </button>
                  </div>
                </form>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {patient.visitNotes.map((note) => (
                  <div
                    key={note.id}
                    style={{
                      background: "#FAFBFF",
                      border: "1px solid #E2E5F8",
                      borderRadius: "12px",
                      padding: "16px 20px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                      <strong style={{ fontSize: "14.5px", color: "var(--primary-dark)" }}>
                        Consultation by {note.doctorName}
                      </strong>
                      <span style={{ fontSize: "12px", color: "var(--muted)" }}>{note.date}</span>
                    </div>

                    <div style={{ fontSize: "13px", color: "var(--ink)", display: "grid", gap: "6px" }}>
                      <div>
                        <strong style={{ color: "var(--primary-dark)" }}>Chief Complaint: </strong>
                        <span>{note.chiefComplaint}</span>
                      </div>
                      <div>
                        <strong style={{ color: "var(--primary-dark)" }}>Clinical Findings: </strong>
                        <span>{note.clinicalFindings}</span>
                      </div>
                      <div>
                        <strong style={{ color: "var(--primary-dark)" }}>Diagnosis: </strong>
                        <span style={{ fontWeight: 700, color: "var(--primary)" }}>{note.differentialDiagnosis}</span>
                      </div>
                      <div>
                        <strong style={{ color: "var(--primary-dark)" }}>Treatment Plan: </strong>
                        <span>{note.treatmentPlan}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. VISITS TIMELINE */}
          {activeTab === "visits" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px 18px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <strong>27 Nov 2026 · Today</strong>
                  <span className="status-badge confirmed">Confirmed</span>
                </div>
                <p style={{ fontSize: "13px", color: "var(--muted)", margin: "4px 0 0" }}>
                  Follow-up Consultation with Dr. Tejas Kolhe · In-Clinic Offline Visit · Fee: ₹800 (Paid via UPI)
                </p>
              </div>

              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px 18px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <strong>14 Oct 2026</strong>
                  <span className="status-badge completed">Completed</span>
                </div>
                <p style={{ fontSize: "13px", color: "var(--muted)", margin: "4px 0 0" }}>
                  Initial Consultation with Dr. Tejas Kolhe · Prescribed Telmisartan 40mg · Fee: ₹800 (Paid Cash)
                </p>
              </div>
            </div>
          )}

          {/* 5. PATHOLOGY */}
          {activeTab === "pathology" && (
            <div>
              <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px", marginBottom: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <strong>LAB-801: Complete Blood Count (CBC) with ESR</strong>
                    <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "2px" }}>
                      Collected: 27 Nov 2026 · Specimen: Whole Blood EDTA
                    </div>
                  </div>
                  <span className="status-badge paid">Report Ready</span>
                </div>
                <div style={{ marginTop: "10px", fontSize: "12.5px", background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #E2E5F8" }}>
                  <strong>Findings: </strong>Hb 14.8 g/dL, Total WBC 7,400 /mcL, Platelets 2.4 Lakhs/mcL. All parameters within normal reference intervals.
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
