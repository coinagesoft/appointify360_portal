"use client";

import React, { useState } from "react";
import {
  Appointment,
  MedicalHistory,
  PathologySample,
  PatientRecord,
  VitalsRecord,
  VisitNote,
} from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import {
  IconCross,
  IconPlus,
  IconEdit,
  IconTrash,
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

type MedicalHistoryDraft = {
  allergies: string;
  chronicConditions: string;
  pastSurgeries: string;
  familyHistory: string;
  lifestyleHabits: string;
  currentMedications: string;
  bloodGroup: string;
};

const NOTE_TEMPLATES = {
  "General consultation": {
    complaint: "Presenting complaint, onset, duration, and associated symptoms",
    findings: "Relevant examination findings and observations",
    diagnosis: "Clinical assessment / differential diagnosis",
    treatment: "Plan, medication advice, investigations, and return precautions",
  },
  "Follow-up review": {
    complaint: "Interval symptoms and response to the previous treatment",
    findings: "Changes since the last visit and current examination",
    diagnosis: "Updated assessment",
    treatment: "Continue, adjust, or stop treatment; next review plan",
  },
  "Gastroenterology": {
    complaint: "GI symptoms, onset, duration, bowel changes, and relevant triggers",
    findings: "Abdominal examination and relevant investigation findings",
    diagnosis: "Gastrointestinal assessment / differential diagnosis",
    treatment: "Treatment, diet advice, investigations, and follow-up plan",
  },
} as const;

function isNoteTemplate(value: string): value is keyof typeof NOTE_TEMPLATES {
  return Object.prototype.hasOwnProperty.call(NOTE_TEMPLATES, value);
}

function toMedicalHistoryDraft(history: MedicalHistory): MedicalHistoryDraft {
  return {
    allergies: history.allergies.join("\n"),
    chronicConditions: history.chronicConditions.join("\n"),
    pastSurgeries: history.pastSurgeries.join("\n"),
    familyHistory: history.familyHistory.join("\n"),
    lifestyleHabits: history.lifestyleHabits.join("\n"),
    currentMedications: history.currentMedications.join("\n"),
    bloodGroup: history.bloodGroup,
  };
}

function vitalTrendPoints(records: VitalsRecord[], valueFor: (record: VitalsRecord) => number) {
  const values = [...records].slice(0, 8).reverse().map(valueFor);
  if (!values.length) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  return values.map((value, index) => {
    const x = values.length === 1 ? 150 : 12 + (index * 276) / (values.length - 1);
    const y = 72 - ((value - min) / (max - min || 1)) * 52;
    return `${x},${y}`;
  }).join(" ");
}

function VitalTrendChart({
  records,
  title,
  unit,
  valueFor,
  color,
}: {
  records: VitalsRecord[];
  title: string;
  unit: string;
  valueFor: (record: VitalsRecord) => number;
  color: string;
}) {
  const points = vitalTrendPoints(records, valueFor);
  return (
    <div style={{ border: "1px solid #E2E5F8", background: "#fff", borderRadius: "12px", padding: "12px 14px" }}>
      <strong style={{ color: "var(--primary-dark)", fontSize: "13px" }}>{title}</strong>
      {records.length > 0 ? (
        <>
          <svg viewBox="0 0 300 92" role="img" aria-label={`${title} trend`} style={{ display: "block", width: "100%", height: "84px" }}>
            <line x1="8" y1="76" x2="292" y2="76" stroke="#E2E5F8" />
            {records.length > 1 && <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            {points.split(" ").map((point, index) => {
              const [cx, cy] = point.split(",");
              return <circle key={index} cx={cx} cy={cy} r="4" fill={color} />;
            })}
          </svg>
          <span style={{ fontSize: "11px", color: "var(--muted)" }}>
            Latest: {valueFor(records[0])} {unit} · {records.length} readings
          </span>
        </>
      ) : <span style={{ display: "block", padding: "22px 0", fontSize: "12px", color: "var(--muted)" }}>No readings recorded.</span>}
    </div>
  );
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
  const { hasFeature, doctorName } = useEntitlements();
  const [activeTab, setActiveTab] = useState<"vitals" | "history" | "notes" | "visits" | "pathology">("vitals");
  const [editingHistory, setEditingHistory] = useState(false);
  const [historyDraft, setHistoryDraft] = useState<MedicalHistoryDraft>(() =>
    toMedicalHistoryDraft(patient.medicalHistory)
  );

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
  const [editingVitalsId, setEditingVitalsId] = useState<string | null>(null);

  // Visit Note entry form state
  const [showAddNote, setShowAddNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteAppointmentId, setNoteAppointmentId] = useState("");
  const [noteTemplate, setNoteTemplate] = useState<keyof typeof NOTE_TEMPLATES>("General consultation");
  const [noteStatus, setNoteStatus] = useState<"draft" | "final">("final");
  const [amendmentReason, setAmendmentReason] = useState("");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [findings, setFindings] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [internalDoctorNotes, setInternalDoctorNotes] = useState("");
  const [saveError, setSaveError] = useState("");

  function startEditingHistory() {
    setHistoryDraft(toMedicalHistoryDraft(patient.medicalHistory));
    setSaveError("");
    setEditingHistory(true);
  }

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
    { id: "notes", label: "Doctor Notes", count: patient.visitNotes.length },
    { id: "visits", label: "Past Visits Timeline", count: patient.totalVisits },
    { id: "pathology", label: "Lab & Pathology", count: patientSamples.length },
  ];
  const visibleTabs = tabs.filter((tab) => {
    if (tab.id === "vitals") return hasFeature("emr_vitals");
    if (tab.id === "history") return hasFeature("emr_history");
    if (tab.id === "notes") return true;
    if (tab.id === "pathology") return hasFeature("pathology_workflow");
    return hasFeature("appointments_queue");
  });
  const selectedTab = visibleTabs.some((tab) => tab.id === activeTab) ? activeTab : visibleTabs[0]?.id;

  function notesForAppointment(appointment: Appointment) {
    const visitDate = displayDate(appointment.date);
    const dateIsUnique = patientAppointments.filter((item) => displayDate(item.date) === visitDate).length === 1;
    return patient.visitNotes.filter((note) =>
      note.appointmentId === appointment.id || (!note.appointmentId && dateIsUnique && note.date === visitDate)
    );
  }

  async function handleSaveVitals(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weight);
    const heightCm = Number(height);
    const values = [bpSys, bpDia, pulse, temp, spO2, respiratoryRate, weight, height];
    if (values.some((value) => value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) <= 0)) {
      setSaveError("Enter a positive numeric value for each required vital.");
      return;
    }
    if (Number(spO2) > 100 || (sugar.trim() && (!Number.isFinite(Number(sugar)) || Number(sugar) <= 0))) {
      setSaveError("SpO₂ must be 100% or less and blood sugar must be a positive number.");
      return;
    }
    const h = heightCm / 100;
    const computedBmi = parseFloat((w / (h * h)).toFixed(1));
    const now = new Date();

    const newVit: VitalsRecord = {
      id: editingVitalsId || `VIT-${Date.now()}`,
      date: patient.vitalsHistory.find((record) => record.id === editingVitalsId)?.date ||
        new Intl.DateTimeFormat("en-IN", {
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
      recordedBy: patient.vitalsHistory.find((record) => record.id === editingVitalsId)?.recordedBy || doctorName,
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      vitalsHistory: editingVitalsId
        ? patient.vitalsHistory.map((record) => record.id === editingVitalsId ? newVit : record)
        : [newVit, ...patient.vitalsHistory],
    };

    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not save vitals. Check the API error and try again.");
      return;
    }
    setShowAddVitals(false);
    setEditingVitalsId(null);
    setBpSys("");
    setBpDia("");
    setPulse("");
    setTemp("");
    setSpO2("");
    setRespiratoryRate("");
    setWeight("");
    setHeight("");
    setSugar("");
  }

  function editVitals(record: VitalsRecord) {
    setEditingVitalsId(record.id);
    setBpSys(String(record.bpSystolic));
    setBpDia(String(record.bpDiastolic));
    setPulse(String(record.pulse));
    setTemp(String(record.temperature));
    setSpO2(String(record.spO2));
    setRespiratoryRate(String(record.respiratoryRate));
    setWeight(String(record.weightKg));
    setHeight(String(record.heightCm));
    setSugar(record.bloodSugarMgDl === undefined ? "" : String(record.bloodSugarMgDl));
    setSaveError("");
    setShowAddVitals(true);
  }

  async function deleteVitals(record: VitalsRecord) {
    if (!window.confirm(`Delete the vitals recorded on ${record.date}?`)) return;
    setSaveError("");
    const updatedPatient: PatientRecord = {
      ...patient,
      vitalsHistory: patient.vitalsHistory.filter((item) => item.id !== record.id),
    };
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not delete vitals. Check the API error and try again.");
    }
  }

  function cancelVitalsEdit() {
    setShowAddVitals(false);
    setEditingVitalsId(null);
    setBpSys("");
    setBpDia("");
    setPulse("");
    setTemp("");
    setSpO2("");
    setRespiratoryRate("");
    setWeight("");
    setHeight("");
    setSugar("");
    setSaveError("");
  }

  function beginVitalsEntry() {
    setEditingVitalsId(null);
    setBpSys("");
    setBpDia("");
    setPulse("");
    setTemp("");
    setSpO2("");
    setRespiratoryRate("");
    setWeight("");
    setHeight("");
    setSugar("");
    setSaveError("");
    setShowAddVitals(true);
  }

  function resetNoteForm() {
    setShowAddNote(false);
    setEditingNoteId(null);
    setNoteAppointmentId("");
    setNoteTemplate("General consultation");
    setNoteStatus("final");
    setAmendmentReason("");
    setChiefComplaint("");
    setFindings("");
    setDiagnosis("");
    setTreatment("");
    setInternalDoctorNotes("");
  }

  function startNewNote(appointmentId = "") {
    resetNoteForm();
    setNoteAppointmentId(appointmentId);
    setSaveError("");
    setShowAddNote(true);
  }

  function editNote(note: VisitNote) {
    setEditingNoteId(note.id);
    setNoteAppointmentId(note.appointmentId || "");
    setNoteTemplate(note.template && isNoteTemplate(note.template)
      ? note.template
      : "General consultation");
    setNoteStatus(note.status || "final");
    setAmendmentReason("");
    setChiefComplaint(note.chiefComplaint);
    setFindings(note.clinicalFindings);
    setDiagnosis(note.differentialDiagnosis);
    setTreatment(note.treatmentPlan);
    setInternalDoctorNotes(note.internalDoctorNotes || "");
    setSaveError("");
    setShowAddNote(true);
  }

  async function deleteDraftNote(note: VisitNote) {
    if ((note.status || "final") !== "draft") return;
    if (!window.confirm("Delete this draft clinical note?")) return;
    const updatedPatient: PatientRecord = {
      ...patient,
      visitNotes: patient.visitNotes.filter((item) => item.id !== note.id),
    };
    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not delete the draft note. Check the API error and try again.");
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!chiefComplaint.trim() || !diagnosis.trim()) {
      setSaveError("Chief complaint and diagnosis are required.");
      return;
    }
    const existing = patient.visitNotes.find((note) => note.id === editingNoteId);
    const isAmendment = Boolean(existing && (existing.status || "final") === "final");
    if (isAmendment && !amendmentReason.trim()) {
      setSaveError("Add a reason before amending a finalized note.");
      return;
    }
    const currentDate = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeZone: "Asia/Kolkata",
    }).format(new Date());
    const linkedAppointment = appointments.find((appointment) => appointment.id === noteAppointmentId);
    const date = existing?.date || (linkedAppointment ? displayDate(linkedAppointment.date) : currentDate);
    const amendments = isAmendment && existing
      ? [
          ...(existing.amendments || []),
          {
            date: currentDate,
            doctorName,
            reason: amendmentReason.trim(),
            previousVersion: {
              chiefComplaint: existing.chiefComplaint,
              clinicalFindings: existing.clinicalFindings,
              differentialDiagnosis: existing.differentialDiagnosis,
              treatmentPlan: existing.treatmentPlan,
              internalDoctorNotes: existing.internalDoctorNotes,
            },
          },
        ]
      : existing?.amendments;

    const newNote: VisitNote = {
      id: existing?.id || `VN-${Date.now()}`,
      appointmentId: existing?.appointmentId || noteAppointmentId || undefined,
      date,
      doctorName,
      chiefComplaint: chiefComplaint.trim(),
      clinicalFindings: findings.trim(),
      differentialDiagnosis: diagnosis.trim(),
      treatmentPlan: treatment.trim(),
      internalDoctorNotes: internalDoctorNotes.trim() || undefined,
      template: noteTemplate,
      status: isAmendment ? "final" : noteStatus,
      amendments,
    };

    const updatedPatient: PatientRecord = {
      ...patient,
      visitNotes: existing
        ? patient.visitNotes.map((note) => note.id === existing.id ? newNote : note)
        : [newNote, ...patient.visitNotes],
    };

    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not save clinical note. Check the API error and try again.");
      return;
    }
    resetNoteForm();
  }

  async function handleSaveHistory(e: React.FormEvent) {
    e.preventDefault();
    const asList = (value: string) =>
      value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const medicalHistory: MedicalHistory = {
      allergies: asList(historyDraft.allergies),
      chronicConditions: asList(historyDraft.chronicConditions),
      pastSurgeries: asList(historyDraft.pastSurgeries),
      familyHistory: asList(historyDraft.familyHistory),
      lifestyleHabits: asList(historyDraft.lifestyleHabits),
      currentMedications: asList(historyDraft.currentMedications),
      bloodGroup: historyDraft.bloodGroup.trim(),
    };
    const updatedPatient: PatientRecord = {
      ...patient,
      bloodGroup: medicalHistory.bloodGroup,
      medicalHistory,
    };
    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not save medical history. Check the API error and try again.");
      return;
    }
    setEditingHistory(false);
  }

  const editingNote = patient.visitNotes.find((note) => note.id === editingNoteId);
  const isAmendingFinalNote = Boolean(editingNote && (editingNote.status || "final") === "final");
  const noteAppointment = patientAppointments.find((appointment) => appointment.id === noteAppointmentId);

  return (
    <div className="admin-drawer-overlay patient-history-overlay" role="presentation">
      <section
        className="admin-drawer-panel admin-drawer-panel-patient"
        role="dialog"
        aria-modal="true"
        aria-label="Patient clinical history"
      >
        <header className="drawer-header">
          <div className="drawer-title-wrap">
            <span className="drawer-icon-badge" aria-hidden="true">
              {patient.name.split(" ").map((n) => n[0]).join("")}
            </span>
            <div>
              <h3>{patient.name}</h3>
              <p className="drawer-subtitle">
                Patient clinical history · {patient.age || "Age not recorded"} · {patient.gender} · {patient.phone}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {onPrescribe && hasFeature("prescriptions_rx") && (
              <button
                type="button"
                className="rx2-lh-btn"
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
              className="btn-drawer-close"
              aria-label="Close patient history"
            >
              <IconCross size={18} />
            </button>
          </div>
        </header>

        {/* Patient Profile Ribbon */}
        <div
          className="patient-history-summary"
          style={{
            padding: "14px 24px",
            background: "#FAFBFF",
            borderBottom: "1px solid #E2E5F8",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: "10px",
            fontSize: "12.5px",
          }}
        >
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Age / Gender</span>
            <strong>{patient.age} Yrs · {patient.gender}</strong>
          </div>
          {hasFeature("emr_history") && <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Blood Group</span>
            <strong style={{ color: "#E11D48" }}>{patient.bloodGroup || "Not recorded"}</strong>
          </div>}
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Contact Phone</span>
            <strong>{patient.phone}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Total Consultations</span>
            <strong>{patient.totalVisits} Visits</strong>
          </div>
          {hasFeature("payments_billing") && <div>
            <span style={{ color: "var(--muted)", display: "block" }}>Account Balance</span>
            <strong style={{ color: patient.outstandingBalance > 0 ? "var(--cta)" : "#059669" }}>
              {patient.outstandingBalance > 0 ? `₹${patient.outstandingBalance} Due` : "Cleared"}
            </strong>
          </div>}
        </div>

        {/* Allergy Warning Banner if Allergies present */}
        {hasFeature("emr_history") && patient.medicalHistory.allergies.length > 0 && (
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
          className="patient-history-tabs"
          style={{
            display: "flex",
            gap: "4px",
            borderBottom: "1px solid #E2E5F8",
            padding: "0 24px",
            background: "#ffffff",
            overflowX: "auto",
            flexShrink: 0,
          }}
        >
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`patient-history-tab ${selectedTab === tab.id ? "active" : ""}`}
              style={{
                padding: "12px 14px",
                border: "none",
                background: "transparent",
                borderBottom: selectedTab === tab.id ? "3px solid var(--secondary)" : "3px solid transparent",
                color: selectedTab === tab.id ? "var(--primary-dark)" : "var(--muted)",
                fontWeight: selectedTab === tab.id ? 700 : 600,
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
                    background: selectedTab === tab.id ? "#EEF0FF" : "#F3F4FF",
                    color: selectedTab === tab.id ? "var(--primary)" : "var(--muted)",
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Contents */}
        <div className="drawer-scroll-body">
          {saveError && <p role="alert" className="admin-alert alert-error">{saveError}</p>}
          {/* 1. VITALS */}
          {selectedTab === "vitals" && (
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
                  onClick={() => showAddVitals ? cancelVitalsEdit() : beginVitalsEntry()}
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
                  {editingVitalsId ? "Update Vitals Entry" : "Record New Vitals Entry"}
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "12px" }}>
                    <div className="field">
                      <label>BP Systolic (mmHg)</label>
                      <input className="input" type="number" min="1" value={bpSys} onChange={(e) => setBpSys(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>BP Diastolic (mmHg)</label>
                      <input className="input" type="number" min="1" value={bpDia} onChange={(e) => setBpDia(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Pulse (bpm)</label>
                      <input className="input" type="number" min="1" value={pulse} onChange={(e) => setPulse(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Temperature (°F)</label>
                      <input className="input" type="number" min="1" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} required />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "14px" }}>
                    <div className="field">
                      <label>SpO2 Oxygen (%)</label>
                      <input className="input" type="number" min="1" max="100" value={spO2} onChange={(e) => setSpO2(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Respiratory Rate (/min)</label>
                      <input className="input" type="number" min="1" value={respiratoryRate} onChange={(e) => setRespiratoryRate(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Weight (kg)</label>
                      <input className="input" type="number" min="0.1" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Height (cm)</label>
                      <input className="input" type="number" min="1" value={height} onChange={(e) => setHeight(e.target.value)} required />
                    </div>
                    <div className="field">
                      <label>Blood Sugar (mg/dL)</label>
                      <input className="input" type="number" min="1" value={sugar} onChange={(e) => setSugar(e.target.value)} />
                    </div>
                  </div>
                  {saveError && <p role="alert" className="admin-alert alert-error">{saveError}</p>}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={cancelVitalsEdit}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: "var(--secondary)", color: "#fff" }}>
                      {editingVitalsId ? "Update Vitals" : "Save Vitals"}
                    </button>
                  </div>
                </form>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", marginBottom: "20px" }}>
                <VitalTrendChart records={patient.vitalsHistory} title="Systolic Blood Pressure" unit="mmHg" valueFor={(record) => record.bpSystolic} color="#565ACF" />
                <VitalTrendChart records={patient.vitalsHistory} title="Pulse" unit="bpm" valueFor={(record) => record.pulse} color="#0891B2" />
                <VitalTrendChart records={patient.vitalsHistory} title="Weight" unit="kg" valueFor={(record) => record.weightKg} color="#059669" />
                <VitalTrendChart records={patient.vitalsHistory} title="BMI" unit="kg/m²" valueFor={(record) => record.bmi} color="#D97706" />
              </div>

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
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patient.vitalsHistory.length === 0 && (
                      <tr><td colSpan={11}>No vitals have been recorded.</td></tr>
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
                        <td>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => editVitals(v)} aria-label={`Edit vitals from ${v.date}`}>
                              <IconEdit size={14} />
                            </button>
                            <button type="button" className="rx2-icon-btn rx2-del" onClick={() => void deleteVitals(v)} aria-label={`Delete vitals from ${v.date}`}>
                              <IconTrash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. MEDICAL HISTORY */}
          {selectedTab === "history" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <div>
                  <h3 style={{ fontSize: "16px", color: "var(--primary-dark)", margin: 0 }}>
                    Medical History
                  </h3>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                    Allergies, conditions, medications, surgeries, family history, and lifestyle.
                  </span>
                </div>
                {!editingHistory && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ background: "var(--primary)", color: "#fff", fontSize: "12.5px" }}
                    onClick={startEditingHistory}
                  >
                    Edit History
                  </button>
                )}
              </div>
              {editingHistory ? (
                <form onSubmit={handleSaveHistory}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    {([
                      ["allergies", "Allergies"],
                      ["chronicConditions", "Chronic Conditions"],
                      ["currentMedications", "Current Medications"],
                      ["pastSurgeries", "Past Surgeries"],
                      ["familyHistory", "Family History"],
                      ["lifestyleHabits", "Lifestyle Habits"],
                    ] as const).map(([field, label]) => (
                      <div className="field" key={field}>
                        <label htmlFor={`history-${field}`}>{label}</label>
                        <textarea
                          id={`history-${field}`}
                          className="input"
                          rows={3}
                          style={{ height: "auto" }}
                          value={historyDraft[field]}
                          onChange={(event) =>
                            setHistoryDraft((current) => ({ ...current, [field]: event.target.value }))
                          }
                          placeholder="One item per line"
                        />
                      </div>
                    ))}
                    <div className="field">
                      <label htmlFor="history-blood-group">Blood Group</label>
                      <select
                        id="history-blood-group"
                        className="select"
                        value={historyDraft.bloodGroup}
                        onChange={(event) =>
                          setHistoryDraft((current) => ({ ...current, bloodGroup: event.target.value }))
                        }
                      >
                        <option value="">Not recorded</option>
                        {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
                          <option key={group} value={group}>{group}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "12px" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingHistory(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: "var(--secondary)", color: "#fff" }}>
                      Save Medical History
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  {([
                    ["Allergies", patient.medicalHistory.allergies],
                    ["Chronic Conditions & Comorbidities", patient.medicalHistory.chronicConditions],
                    ["Current Ongoing Medications", patient.medicalHistory.currentMedications],
                    ["Past Surgical History", patient.medicalHistory.pastSurgeries],
                    ["Family Medical History", patient.medicalHistory.familyHistory],
                    ["Lifestyle Habits", patient.medicalHistory.lifestyleHabits],
                  ] as const).map(([heading, items]) => (
                    <div key={heading} style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "16px" }}>
                      <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--primary-dark)" }}>{heading}</h4>
                      {items.length > 0 ? (
                        <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "var(--ink)" }}>
                          {items.map((item, index) => <li key={`${heading}-${index}`} style={{ marginBottom: "6px" }}>{item}</li>)}
                        </ul>
                      ) : <span style={{ fontSize: "13px", color: "var(--muted)" }}>Not recorded</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. VISIT NOTES */}
          {selectedTab === "notes" && (
            <div>
              <div className="patient-history-notes-header">
                <div>
                  <h3>Clinical notes</h3>
                  <p>Notes are attached to the visit they document.</p>
                </div>
                <button
                  type="button"
                  className="patient-history-new-note"
                  onClick={() => showAddNote ? resetNoteForm() : startNewNote()}
                >
                  <IconPlus size={14} />
                  <span>{showAddNote ? "Cancel" : "New note"}</span>
                </button>
              </div>

              {showAddNote && (
                <form
                  className="patient-history-note-form"
                  onSubmit={handleSaveNote}
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#F8F9FF",
                    border: "1px solid #D8DCFA",
                    marginBottom: "20px",
                  }}
                >
                  {noteAppointment && (
                    <div className="patient-history-note-context">
                      Note for visit on {displayDate(noteAppointment.date)}{noteAppointment.time ? ` at ${noteAppointment.time}` : ""}
                    </div>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div className="field">
                      <label htmlFor="note-template">Clinical note template</label>
                      <select
                        id="note-template"
                        className="select"
                        value={noteTemplate}
                        onChange={(event) => {
                          if (isNoteTemplate(event.target.value)) setNoteTemplate(event.target.value);
                        }}
                      >
                        {Object.keys(NOTE_TEMPLATES).map((template) => (
                          <option key={template} value={template}>{template}</option>
                        ))}
                      </select>
                    </div>
                    {!isAmendingFinalNote && (
                      <div className="field">
                        <label htmlFor="note-status">Note status</label>
                        <select
                          id="note-status"
                          className="select"
                          value={noteStatus}
                          onChange={(event) => setNoteStatus(event.target.value === "draft" ? "draft" : "final")}
                        >
                          <option value="draft">Save as draft</option>
                          <option value="final">Finalize note</option>
                        </select>
                      </div>
                    )}
                  </div>
                  {isAmendingFinalNote && (
                    <div className="field" style={{ marginBottom: "12px" }}>
                      <label htmlFor="note-amendment-reason">Reason for amending finalized note *</label>
                      <input
                        id="note-amendment-reason"
                        className="input"
                        value={amendmentReason}
                        onChange={(event) => setAmendmentReason(event.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div className="field" style={{ marginBottom: "10px" }}>
                    <label htmlFor="note-chief-complaint">Chief complaints *</label>
                    <textarea
                      id="note-chief-complaint"
                      className="input"
                      rows={2}
                      style={{ height: "auto" }}
                      value={chiefComplaint}
                      onChange={(e) => setChiefComplaint(e.target.value)}
                      placeholder={NOTE_TEMPLATES[noteTemplate].complaint}
                      required
                    />
                  </div>
                  <div className="field" style={{ marginBottom: "10px" }}>
                    <label htmlFor="note-findings">Clinical examination &amp; findings</label>
                    <textarea
                      id="note-findings"
                      className="input"
                      rows={3}
                      style={{ height: "auto" }}
                      value={findings}
                      onChange={(e) => setFindings(e.target.value)}
                      placeholder={NOTE_TEMPLATES[noteTemplate].findings}
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div className="field">
                      <label htmlFor="note-diagnosis">Diagnosis *</label>
                      <input
                        id="note-diagnosis"
                        className="input"
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder={NOTE_TEMPLATES[noteTemplate].diagnosis}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="note-treatment">Treatment plan</label>
                      <textarea
                        id="note-treatment"
                        className="input"
                        rows={2}
                        style={{ height: "auto" }}
                        value={treatment}
                        onChange={(e) => setTreatment(e.target.value)}
                        placeholder={NOTE_TEMPLATES[noteTemplate].treatment}
                      />
                    </div>
                  </div>
                  <div className="field" style={{ marginBottom: "12px" }}>
                    <label htmlFor="note-internal">Internal doctor notes</label>
                    <textarea
                      id="note-internal"
                      className="input"
                      rows={2}
                      style={{ height: "auto" }}
                      value={internalDoctorNotes}
                      onChange={(e) => setInternalDoctorNotes(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={resetNoteForm}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: "var(--secondary)", color: "#fff" }}>
                      {isAmendingFinalNote ? "Save Amendment" : noteStatus === "draft" ? "Save Draft" : "Finalize Note"}
                    </button>
                  </div>
                </form>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {patient.visitNotes.length === 0 && (
                  <div className="patient-history-note-empty">
                    <strong>No doctor notes yet</strong>
                    <span>Add the clinical details from this patient&apos;s consultation.</span>
                  </div>
                )}
                {patient.visitNotes.map((note) => (
                  <div
                    key={note.id}
                    className="patient-history-note-card"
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
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="status-badge">{note.status || "final"}</span>
                        <span style={{ fontSize: "12px", color: "var(--muted)" }}>{note.date}</span>
                        <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => editNote(note)} aria-label={`Edit note dated ${note.date}`}>
                          <IconEdit size={14} />
                        </button>
                        {(note.status || "final") === "draft" && (
                          <button type="button" className="rx2-icon-btn rx2-del" onClick={() => void deleteDraftNote(note)} aria-label={`Delete draft note dated ${note.date}`}>
                            <IconTrash size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: "13px", color: "var(--ink)", display: "grid", gap: "6px" }}>
                      {note.template && <span style={{ color: "var(--muted)", fontSize: "11.5px" }}>Template: {note.template}</span>}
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
                      {note.internalDoctorNotes && (
                        <div>
                          <strong style={{ color: "var(--primary-dark)" }}>Internal Notes: </strong>
                          <span>{note.internalDoctorNotes}</span>
                        </div>
                      )}
                    </div>
                    {note.amendments && note.amendments.length > 0 && (
                      <details style={{ marginTop: "10px", fontSize: "12px" }}>
                        <summary style={{ cursor: "pointer", color: "var(--primary)" }}>
                          Amendment history ({note.amendments.length})
                        </summary>
                        <div style={{ display: "grid", gap: "8px", marginTop: "8px" }}>
                          {note.amendments.map((amendment, index) => (
                            <div key={`${note.id}-amendment-${index}`} style={{ background: "#fff", border: "1px solid #E2E5F8", borderRadius: "8px", padding: "10px" }}>
                              <strong>{amendment.date} · {amendment.doctorName}</strong>
                              <div>Reason: {amendment.reason}</div>
                              <div>Prior diagnosis: {amendment.previousVersion.differentialDiagnosis}</div>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. VISITS TIMELINE */}
          {selectedTab === "visits" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {patientAppointments.length === 0 && (
                <p className="admin-empty-state">No appointments are recorded for this patient.</p>
              )}
              {patientAppointments.map((appointment) => {
                const visitNotes = notesForAppointment(appointment);
                return (
                <div key={appointment.id} className="patient-history-visit" style={{ background: "#FAFBFF", border: "1px solid #E2E5F8", borderRadius: "12px", padding: "14px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <strong>{displayDate(appointment.date)}{appointment.time ? ` · ${appointment.time}` : ""}</strong>
                    <span className={`status-badge patient-history-visit-status ${appointment.status}`}>{appointment.status}</span>
                  </div>
                  <p className="patient-history-visit-meta" style={{ fontSize: "13px", color: "var(--muted)", margin: "4px 0 0" }}>
                    {appointment.visitType} with {appointment.doctorName || "Doctor not recorded"} · {appointment.consultationMode}
                    {" · Fee: "}{appointment.fee ? `₹${appointment.fee.toLocaleString("en-IN")}` : "Not recorded"}
                    {hasFeature("payments_billing") && <>{" · Payment: "}{appointment.paymentStatus}
                    {appointment.paymentMethod ? ` (${appointment.paymentMethod})` : ""}</>}
                  </p>
                  <div className="patient-history-linked-notes">
                    <div className="patient-history-linked-notes-heading">
                      <strong>Doctor notes</strong>
                      <span>{visitNotes.length}</span>
                    </div>
                    {visitNotes.map((note) => (
                      <div key={note.id} className="patient-history-linked-note">
                        <span>{note.chiefComplaint}</span>
                        {note.differentialDiagnosis && <strong>{note.differentialDiagnosis}</strong>}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="patient-history-add-note"
                      onClick={() => {
                        setActiveTab("notes");
                        startNewNote(appointment.id);
                      }}
                    >
                      {visitNotes.length ? "Add another note" : "Add note to this visit"}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* 5. PATHOLOGY */}
          {selectedTab === "pathology" && (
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
