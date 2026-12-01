"use client";

import React, { useState } from "react";
import { Appointment, PathologySample, PatientRecord, VitalsRecord, VisitNote } from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import UpgradeBanner from "./UpgradeBanner";
import {
  IconCross,
  IconPlus,
} from "./AdminIcons";

function displayDate(value: string) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

interface PatientHistoryModalProps {
  patient: PatientRecord;
  appointments: Appointment[];
  pathologySamples: PathologySample[];
  onClose: () => void;
  onUpdatePatient: (updated: PatientRecord) => Promise<boolean>;
  onPrescribe?: (patient: PatientRecord) => void;
}

export default function PatientHistoryModal({
  patient,
  appointments,
  pathologySamples,
  onClose,
  onUpdatePatient,
  onPrescribe,
}: PatientHistoryModalProps) {
  const { canAccess, doctorName } = useEntitlements();
  const [activeTab, setActiveTab] = useState<"vitals" | "history" | "notes" | "visits" | "pathology">("vitals");

  // Vitals entry form state
  const [showAddVitals, setShowAddVitals] = useState(false);
  const [bpSys, setBpSys] = useState("");
  const [bpDia, setBpDia] = useState("");
  const [pulse, setPulse] = useState("");
  const [temp, setTemp] = useState("");
  const [spO2, setSpO2] = useState("");
  const [respiratoryRate, setRespiratoryRate] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [sugar, setSugar] = useState("");

  // Visit Note entry form state
  const [showAddNote, setShowAddNote] = useState(false);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [findings, setFindings] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [saveError, setSaveError] = useState("");

  const latestVitals = patient.vitalsHistory[0];
  const patientAppointments = appointments.filter((appointment) => {
    if (patient.email && appointment.patientEmail) {
      return patient.email.toLowerCase() === appointment.patientEmail.toLowerCase();
    }
    if (patient.phone && appointment.patientPhone) {
      return patient.phone === appointment.patientPhone;
    }
    return patient.name.toLowerCase() === appointment.patientName.toLowerCase();
  });
  const patientSamples = pathologySamples.filter((sample) => {
    if (patient.phone && sample.patientPhone) return patient.phone === sample.patientPhone;
    return patient.name.toLowerCase() === sample.patientName.toLowerCase();
  });
  const tabs: { id: typeof activeTab; label: string; count: number | null }[] = [
    { id: "vitals", label: "Vitals & Biometrics", count: patient.vitalsHistory.length },
    { id: "history", label: "Medical History", count: null },
    { id: "notes", label: "Clinical Visit Notes", count: patient.visitNotes.length },
    { id: "visits", label: "Past Visits Timeline", count: patient.totalVisits },
    { id: "pathology", label: "Lab & Pathology", count: patientSamples.length },
  ];

  async function handleSaveVitals(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weight);
    const heightCm = Number(height);
    const values = [bpSys, bpDia, pulse, temp, spO2, respiratoryRate, weight, height];
    if (values.some((value) => value.trim() === "" || !Number.isFinite(Number(value)))) return;
    if (w <= 0 || heightCm <= 0) return;
    const h = heightCm / 100;
    const computedBmi = parseFloat((w / (h * h)).toFixed(1));
    const now = new Date();

    const newVit: VitalsRecord = {
      id: `VIT-${Date.now()}`,
      date: new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }).format(now),
      bpSystolic: Number(bpSys),
      bpDiastolic: Number(bpDia),
      pulse: Number(pulse),
      temperature: Number(temp),
      spO2: Number(spO2),
      respiratoryRate: Number(respiratoryRate),
      weightKg: w,
      heightCm,
      bmi: computedBmi,
      bloodSugarMgDl: sugar.trim() ? Number(sugar) : undefined,
      recordedBy: doctorName,
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      vitalsHistory: [newVit, ...patient.vitalsHistory],
    };

    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not save vitals. Check the API error and try again.");
      return;
    }
    setShowAddVitals(false);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!chiefComplaint.trim() || !diagnosis.trim()) return;

    const newNote: VisitNote = {
      id: `VN-${Date.now()}`,
      date: new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      }).format(new Date()),
      doctorName,
      chiefComplaint: chiefComplaint.trim(),
      clinicalFindings: findings.trim(),
      differentialDiagnosis: diagnosis.trim(),
      treatmentPlan: treatment.trim(),
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      visitNotes: [newNote, ...patient.visitNotes],
    };

    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not save clinical note. Check the API error and try again.");
      return;
    }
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
          {tabs.map((tab) => (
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
              onClick={() => setActiveTab(tab.id)}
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
          {saveError && <p role="alert" className="admin-alert alert-error">{saveError}</p>}
          {/* 1. VITALS */}
          {activeTab === "vitals" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <div>
                  <h3 style={{ fontSize: "16px", color: "var(--primary-dark)", margin: 0 }}>
                    Vitals & Physiological Metrics
                  </h3>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Enter values measured during this visit.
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
                      <label>Respiratory Rate (/min)</label>
                      <input className="input" type="number" min="1" value={respiratoryRate} onChange={(e) => setRespiratoryRate(e.target.value)} required />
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
                  {saveError && <p role="alert" className="admin-alert alert-error">{saveError}</p>}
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
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>
                      Recorded
                    </span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Pulse Rate</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.pulse} <small style={{ fontSize: "12px" }}>bpm</small>
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Recorded</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>SpO2 Oxygen</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.spO2}%
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Recorded</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Body Mass Index</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.bmi} <small style={{ fontSize: "12px" }}>kg/m²</small>
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>
                      Recorded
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
                      <th>Resp. Rate</th>
                      <th>Weight</th>
                      <th>BMI</th>
                      <th>Blood Sugar</th>
                      <th>Recorded By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patient.vitalsHistory.length === 0 && (
                      <tr><td colSpan={10}>No vitals have been recorded.</td></tr>
                    )}
                    {patient.vitalsHistory.map((v) => (
                      <tr key={v.id}>
                        <td><strong>{v.date}</strong></td>
                        <td>{v.bpSystolic}/{v.bpDiastolic} mmHg</td>
                        <td>{v.pulse} bpm</td>
                        <td>{v.temperature}°F</td>
                        <td>{v.spO2}%</td>
                        <td>{v.respiratoryRate}/min</td>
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
              {patientAppointments.length === 0 && (
                <p className="admin-empty-state">No appointments are recorded for this patient.</p>
              )}
              {patientAppointments.map((appointment) => (
                <div key={appointment.id} style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <strong>{displayDate(appointment.date)}{appointment.time ? ` · ${appointment.time}` : ""}</strong>
                    <span className="status-badge">{appointment.status}</span>
                  </div>
                  <p style={{ fontSize: "13px", color: "var(--muted)", margin: "4px 0 0" }}>
                    {appointment.visitType} with {appointment.doctorName || "Doctor not recorded"} · {appointment.consultationMode}
                    {" · Fee: "}{appointment.fee ? `₹${appointment.fee.toLocaleString("en-IN")}` : "Not recorded"}
                    {" · Payment: "}{appointment.paymentStatus}
                    {appointment.paymentMethod ? ` (${appointment.paymentMethod})` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* 5. PATHOLOGY */}
          {activeTab === "pathology" && (
            <div>
              {patientSamples.length === 0 && (
                <p className="admin-empty-state">No pathology samples are recorded for this patient.</p>
              )}
              {patientSamples.map((sample) => (
                <div key={sample.id} style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px", marginBottom: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <strong>{sample.id}: {sample.testName}</strong>
                      <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "2px" }}>
                        Collection: {sample.collectionDate ? displayDate(sample.collectionDate) : "Not recorded"} · Specimen: {sample.sampleType}
                      </div>
                    </div>
                    <span className="status-badge">{sample.turnaroundStatus}</span>
                  </div>
                  {sample.resultSummary && (
                    <div style={{ marginTop: "10px", fontSize: "12.5px", background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #E2E5F8" }}>
                      <strong>Findings: </strong>{sample.resultSummary}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
