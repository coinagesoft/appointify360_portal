"use client";

import React, { useRef, useState } from "react";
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

function initialsOf(name: string) {
  const parts = name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "DR";
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function plainPreview(value: string, max = 110) {
  const text = value
    .replace(/\r?\n+/g, " ")
    .replace(/(\*\*|__|`|^#{1,3}\s+)/g, "")
    .replace(/(^|\s)[*_•-](?=\S)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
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

/* ------------------------------------------------------------------ */
/*  Scoped styles for the Doctor Notes summary (phn-* classes).        */
/*  Self-contained so it does not depend on the global stylesheet.     */
/* ------------------------------------------------------------------ */
const NOTES_CSS = `
.phn-btn{white-space:nowrap;border:1px solid #cfe0ff;background:#fff;color:#0060d0;font-weight:700;font-size:12.5px;border-radius:8px;padding:7px 14px;cursor:pointer}
.phn-btn:hover{background:#eef4ff}


.phn-list{display:flex;flex-direction:column;gap:12px;width:100%;margin-top:4px}
.phn-card{border:1px solid #d9e2ef;border-radius:10px;background:#fff;overflow:hidden}
.phn-card.open{border-color:#9ec2ff;box-shadow:0 2px 10px rgba(29,111,242,.08)}
.phn-card-head{display:flex;align-items:center;gap:8px;padding-right:12px}
.phn-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:12px;padding:13px 16px;background:transparent;border:0;text-align:left;cursor:pointer;font:inherit;color:inherit}
.phn-toggle:hover{background:#f7faff}
.phn-toggle:focus-visible{outline:2px solid #1d6ff2;outline-offset:-2px}
.phn-chev{flex:none;width:18px;height:18px;color:#64748b;transition:transform .15s}
.phn-card.open .phn-chev{transform:rotate(90deg);color:#1d6ff2}
.phn-card-main{min-width:0;flex:1;display:block}
.phn-card-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.phn-card-date{font-size:14px;font-weight:700;color:#0a1f4d}
.phn-card-doc{font-size:12.5px;color:#64748b}
.phn-preview{display:block;margin-top:3px;font-size:12.5px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.phn-card.open .phn-preview{display:none}
.phn-status{font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px;text-transform:capitalize}
.phn-status.final{background:#dcfce7;color:#166534}
.phn-status.draft{background:#fef3c7;color:#92400e}

.phn-actions{display:flex;gap:6px;flex:none}
.phn-edit-btn{display:inline-flex;align-items:center;gap:5px;border:1px solid #cfe0ff;background:#fff;color:#0060d0;font-weight:700;font-size:12px;border-radius:7px;padding:5px 11px;cursor:pointer}
.phn-edit-btn:hover{background:#eef4ff}
.phn-del-btn{display:inline-grid;place-items:center;width:30px;height:30px;border:1px solid #fecdd3;background:#fff;color:#be123c;border-radius:7px;cursor:pointer}
.phn-del-btn:hover{background:#fff1f2}

.phn-card-body{padding:2px 20px 16px 46px;border-top:1px solid #eef2f7}
.phn-card:not(.open) .phn-card-body{display:none}
.phn-row{max-width:980px;display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;padding:11px 0;border-top:1px solid #eef2f7}
.phn-card-body>.phn-row:first-child{border-top:0}
.phn-row-label{font-size:12.5px;font-weight:700;color:#475569;padding-top:1px}
.phn-row.internal{margin-top:8px;padding:11px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:7px}
.phn-row.internal .phn-row-label{color:#92400e}

.phn-text{font-size:13.5px;line-height:1.65;color:#1e2a47;overflow-wrap:anywhere}
.phn-text strong{color:#0a1f4d}
.phn-text code{background:#eef2f7;border-radius:4px;padding:1px 5px;font-size:12.5px}
.phn-heading{display:block;font-size:14px;margin-top:2px}
.phn-para{margin:0}
.phn-spacer{height:6px}
.phn-li{display:flex;gap:8px;margin:2px 0}
.phn-li>span{flex:none;min-width:16px;color:#1d6ff2;font-weight:700}
.phn-empty-text{font-size:13px;color:#94a3b8;font-style:italic}

.phn-amend{margin-top:10px;border:1px dashed #cfe0ff;border-radius:8px;padding:9px 13px}
.phn-amend summary{cursor:pointer;font-size:12.5px;font-weight:700;color:#0060d0}
.phn-amend p{margin:10px 0 0;font-size:12.5px;line-height:1.55;color:#334155}


.phn-empty{display:flex;flex-direction:column;gap:4px;align-items:center;text-align:center;padding:42px 20px}
.phn-empty strong{color:#0a1f4d;font-size:15px}
.phn-empty span{font-size:13px;color:#64748b}

@media (max-width:680px){
  .phn-card-head{flex-wrap:wrap;padding:0 12px 10px 0}
  .phn-actions{margin-left:46px}
  .phn-card-body{padding-left:16px}
  .phn-row{grid-template-columns:1fr;gap:4px}
}
@media print{
  .phn-actions,.phn-btn,.phn-chev{display:none !important}
  .phn-card{break-inside:avoid}
  .phn-card:not(.open) .phn-card-body{display:block !important}
  .phn-preview{display:none !important}
}
`;

function renderNoteSummary(value: string) {
  if (!value.trim()) return <span className="phn-empty-text">Nothing entered.</span>;
  const renderInline = (line: string, keyPrefix: string) => {
    const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;
    return line.split(tokenPattern).filter(Boolean).map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }
      if (part.startsWith("`") && part.endsWith("`")) return <code key={key}>{part.slice(1, -1)}</code>;
      return <React.Fragment key={key}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="phn-text">
      {value.split(/\r?\n/).map((rawLine, lineIndex) => {
        const line = rawLine.trim();
        if (!line) return <div className="phn-spacer" key={`line-${lineIndex}`} />;
        const heading = line.match(/^#{1,3}\s+(.+)$/);
        if (heading) {
          return (
            <strong className="phn-heading" key={`line-${lineIndex}`}>
              {renderInline(heading[1], `heading-${lineIndex}`)}
            </strong>
          );
        }
        const bullet = line.match(/^(?:[-*•])\s+(.+)$/);
        const numbered = line.match(/^\d+[.)]\s+(.+)$/);
        if (bullet || numbered) {
          const marker = numbered ? `${numbered[0].match(/^\d+/)?.[0]}.` : "•";
          return (
            <div className="phn-li" key={`line-${lineIndex}`}>
              <span>{marker}</span>
              <div>{renderInline((bullet || numbered)![1], `item-${lineIndex}`)}</div>
            </div>
          );
        }
        return (
          <div className="phn-para" key={`line-${lineIndex}`}>
            {renderInline(line, `paragraph-${lineIndex}`)}
          </div>
        );
      })}
    </div>
  );
}

function ClinicalNoteEditor({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows: number;
  required?: boolean;
}) {
  const editorRef = useRef<HTMLTextAreaElement>(null);

  function applyFormatting(format: "bold" | "italic" | "bullet" | "numbered") {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = value.slice(start, end);
    let before = "";
    let after = "";
    let replacement = selected;
    if (format === "bold") {
      before = "**";
      after = "**";
      replacement = selected || "bold text";
    } else if (format === "italic") {
      before = "_";
      after = "_";
      replacement = selected || "italic text";
    } else {
      replacement = (selected || "List item").split("\n").map((line, index) => {
        const marker = format === "bullet" ? "• " : `${index + 1}. `;
        return `${marker}${line}`;
      }).join("\n");
    }
    const nextValue = `${value.slice(0, start)}${before}${replacement}${after}${value.slice(end)}`;
    onChange(nextValue);
    const selectionStart = start + before.length;
    const selectionEnd = selectionStart + replacement.length;
    window.requestAnimationFrame(() => {
      editor.focus();
      editor.setSelectionRange(selectionStart, selectionEnd);
    });
  }

  return (
    <div className="patient-history-editor-field">
      <label htmlFor={id}>{label}{required ? " *" : ""}</label>
      <div className="patient-history-editor-toolbar" role="toolbar" aria-label={`${label} formatting`}>
        <button type="button" onClick={() => applyFormatting("bold")} aria-label="Bold"><strong>B</strong></button>
        <button type="button" onClick={() => applyFormatting("italic")} aria-label="Italic"><em>I</em></button>
        <span aria-hidden="true" />
        <button type="button" onClick={() => applyFormatting("bullet")} aria-label="Bulleted list">• List</button>
        <button type="button" onClick={() => applyFormatting("numbered")} aria-label="Numbered list">1. List</button>
      </div>
      <textarea
        ref={editorRef}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        required={required}
        className="patient-history-rich-editor"
        spellCheck
      />
    </div>
  );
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
    <div style={{ border: "1px solid #E3F3FF", background: "#fff", borderRadius: "12px", padding: "12px 14px" }}>
      <strong style={{ color: "var(--primary-dark)", fontSize: "13px" }}>{title}</strong>
      {records.length > 0 ? (
        <>
          <svg viewBox="0 0 300 92" role="img" aria-label={`${title} trend`} style={{ display: "block", width: "100%", height: "84px" }}>
            <line x1="8" y1="76" x2="292" y2="76" stroke="#E3F3FF" />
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
  const [openNotes, setOpenNotes] = useState<string[]>([]);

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
  const sortedVisitNotes = [...patient.visitNotes].sort(
    (left, right) => (new Date(right.date).getTime() || 0) - (new Date(left.date).getTime() || 0)
  );

  function toggleNote(id: string) {
    setOpenNotes((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  function toggleAllNotes() {
    setOpenNotes((current) =>
      current.length >= sortedVisitNotes.length ? [] : sortedVisitNotes.map((note) => note.id)
    );
  }

  function notesForAppointment(appointment: Appointment) {
    const visitDate = displayDate(appointment.date);
    const dateIsUnique = patientAppointments.filter((item) => displayDate(item.date) === visitDate).length === 1;
    return patient.visitNotes.filter((note) =>
      note.appointmentId === appointment.id || (!note.appointmentId && dateIsUnique && note.date === visitDate)
    );
  }

  function resetVitalsFields() {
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
    resetVitalsFields();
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
    resetVitalsFields();
    setSaveError("");
  }

  function beginVitalsEntry() {
    setEditingVitalsId(null);
    resetVitalsFields();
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
    window.requestAnimationFrame(() => {
      document.querySelector(".patient-history-note-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  async function deleteVisitNote(note: VisitNote) {
    const isDraft = (note.status || "final") === "draft";
    const prompt = isDraft
      ? "Delete this draft clinical note? This cannot be undone."
      : `Delete the finalized clinical note dated ${displayDate(note.date)}? This removes it from the patient record and cannot be undone.`;
    if (!window.confirm(prompt)) return;
    const updatedPatient: PatientRecord = {
      ...patient,
      visitNotes: patient.visitNotes.filter((item) => item.id !== note.id),
    };
    setSaveError("");
    if (!(await onUpdatePatient(updatedPatient))) {
      setSaveError("Could not delete the clinical note. Check the API error and try again.");
    } else if (editingNoteId === note.id) {
      resetNoteForm();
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
    <div className={`admin-drawer-overlay patient-history-overlay${selectedTab === "notes" ? " patient-history-notes-docked" : ""}`} role="presentation">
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
            borderBottom: "1px solid #E3F3FF",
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
            borderBottom: "1px solid #E3F3FF",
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
                    background: selectedTab === tab.id ? "#E3F3FF" : "#F3F4FF",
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
                    border: "1px solid #D6E5F0",
                    marginBottom: "20px",
                  }}
                >
                  <h4 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--primary-dark)" }}>
                  {editingVitalsId ? "Update Vitals Entry" : "Record New Vitals Entry"}
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "12px" }}>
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
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "14px" }}>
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
                <VitalTrendChart records={patient.vitalsHistory} title="Systolic Blood Pressure" unit="mmHg" valueFor={(record) => record.bpSystolic} color="#0060D0" />
                <VitalTrendChart records={patient.vitalsHistory} title="Pulse" unit="bpm" valueFor={(record) => record.pulse} color="#0891B2" />
                <VitalTrendChart records={patient.vitalsHistory} title="Weight" unit="kg" valueFor={(record) => record.weightKg} color="#059669" />
                <VitalTrendChart records={patient.vitalsHistory} title="BMI" unit="kg/m²" valueFor={(record) => record.bmi} color="#D97706" />
              </div>

              {/* Vitals Cards Grid */}
              {latestVitals && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "20px" }}>
                  <div style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Blood Pressure</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.bpSystolic}/{latestVitals.bpDiastolic}
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>
                      Recorded
                    </span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>Pulse Rate</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.pulse} <small style={{ fontSize: "12px" }}>bpm</small>
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Recorded</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "14px" }}>
                    <span style={{ fontSize: "11.5px", color: "var(--muted)", textTransform: "uppercase" }}>SpO2 Oxygen</span>
                    <strong style={{ fontSize: "20px", display: "block", color: "var(--primary-dark)", margin: "4px 0" }}>
                      {latestVitals.spO2}%
                    </strong>
                    <span style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Recorded</span>
                  </div>

                  <div style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "14px" }}>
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
                    <div key={heading} style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "16px" }}>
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
              <style>{NOTES_CSS}</style>

              <div className="patient-history-notes-header">
                <div>
                  <h3>Clinical notes</h3>
                  <p>
                    {patient.visitNotes.length} {patient.visitNotes.length === 1 ? "note" : "notes"} · newest first · click a note to open it
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  {sortedVisitNotes.length > 0 && (
                    <>
                      <button type="button" className="phn-btn" onClick={toggleAllNotes}>
                        {openNotes.length >= sortedVisitNotes.length ? "Collapse all" : "Expand all"}
                      </button>
                      <button type="button" className="phn-btn" onClick={() => window.print()}>
                        Print notes
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="patient-history-new-note"
                    onClick={() => showAddNote ? resetNoteForm() : startNewNote()}
                  >
                    <IconPlus size={14} />
                    <span>{showAddNote ? "Cancel" : "New note"}</span>
                  </button>
                </div>
              </div>

              {showAddNote && (
                <form
                  className="patient-history-note-form"
                  onSubmit={handleSaveNote}
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#F8F9FF",
                    border: "1px solid #D6E5F0",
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
                  <div className="patient-history-note-editor-grid">
                    <ClinicalNoteEditor id="note-chief-complaint" label="Chief complaint" value={chiefComplaint} onChange={setChiefComplaint} placeholder={NOTE_TEMPLATES[noteTemplate].complaint} rows={4} required />
                    <ClinicalNoteEditor id="note-findings" label="Clinical examination & findings" value={findings} onChange={setFindings} placeholder={NOTE_TEMPLATES[noteTemplate].findings} rows={5} />
                    <ClinicalNoteEditor id="note-diagnosis" label="Diagnosis" value={diagnosis} onChange={setDiagnosis} placeholder={NOTE_TEMPLATES[noteTemplate].diagnosis} rows={4} required />
                    <ClinicalNoteEditor id="note-treatment" label="Treatment plan" value={treatment} onChange={setTreatment} placeholder={NOTE_TEMPLATES[noteTemplate].treatment} rows={5} />
                    <ClinicalNoteEditor id="note-internal" label="Internal doctor notes" value={internalDoctorNotes} onChange={setInternalDoctorNotes} placeholder="Private clinical observations" rows={4} />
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

              {/* Clinical record: each note is its own collapsed card */}
                {sortedVisitNotes.length === 0 ? (
                  <div className="phn-empty">
                    <strong>No doctor notes yet</strong>
                    <span>Use New note to add the details of this patient&apos;s consultation.</span>
                  </div>
                ) : (
                  <div className="phn-list">
                    {sortedVisitNotes.map((note) => {
                      const status = note.status || "final";
                      const isOpen = openNotes.includes(note.id);
                      const preview = plainPreview(note.differentialDiagnosis || note.chiefComplaint || "");
                      return (
                        <div className={`phn-card${isOpen ? " open" : ""}`} key={note.id}>
                          <div className="phn-card-head">
                            <button
                              type="button"
                              className="phn-toggle"
                              aria-expanded={isOpen}
                              aria-controls={`phn-body-${note.id}`}
                              onClick={() => toggleNote(note.id)}
                            >
                              <svg className="phn-chev" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                                <path d="M7 4l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              <span className="phn-card-main">
                                <span className="phn-card-top">
                                  <span className="phn-card-date">{displayDate(note.date)}</span>
                                  <span className="phn-card-doc">{note.doctorName || "Doctor not recorded"} · {note.template || "General consultation"}</span>
                                  <span className={`phn-status ${status}`}>{status}</span>
                                </span>
                                {preview && <span className="phn-preview">Diagnosis: {preview}</span>}
                              </span>
                            </button>
                            <div className="phn-actions">
                              <button
                                type="button"
                                className="phn-edit-btn"
                                onClick={() => editNote(note)}
                                aria-label={`Edit note dated ${note.date}`}
                              >
                                <IconEdit size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                className="phn-del-btn"
                                onClick={() => void deleteVisitNote(note)}
                                aria-label={`Delete clinical note dated ${note.date}`}
                                title="Delete note"
                              >
                                <IconTrash size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="phn-card-body" id={`phn-body-${note.id}`}>
                            <div className="phn-row">
                              <div className="phn-row-label">Chief complaint</div>
                              {renderNoteSummary(note.chiefComplaint)}
                            </div>
                            <div className="phn-row">
                              <div className="phn-row-label">Clinical findings</div>
                              {renderNoteSummary(note.clinicalFindings)}
                            </div>
                            <div className="phn-row">
                              <div className="phn-row-label">Diagnosis</div>
                              {renderNoteSummary(note.differentialDiagnosis)}
                            </div>
                            <div className="phn-row">
                              <div className="phn-row-label">Treatment plan</div>
                              {renderNoteSummary(note.treatmentPlan)}
                            </div>
                            {note.internalDoctorNotes && (
                              <div className="phn-row internal">
                                <div className="phn-row-label">Internal notes (private)</div>
                                {renderNoteSummary(note.internalDoctorNotes)}
                              </div>
                            )}
                            {note.amendments && note.amendments.length > 0 && (
                              <details className="phn-amend">
                                <summary>Amendment history ({note.amendments.length})</summary>
                                {note.amendments.map((amendment, index) => (
                                  <p key={`${note.id}-amendment-${index}`}>
                                    <strong>{amendment.date} · {amendment.doctorName}</strong>
                                    <br />
                                    {amendment.reason}
                                    <br />
                                    Prior diagnosis: {amendment.previousVersion.differentialDiagnosis}
                                  </p>
                                ))}
                              </details>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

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
                <div key={appointment.id} className="patient-history-visit" style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "14px 18px" }}>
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
                  {!!appointment.formResponses?.length && <div className="patient-history-form-responses">
                    <strong>Patient-submitted form responses</strong>
                    <dl>{appointment.formResponses.map((response, index) => <div key={`${appointment.id}-form-${index}`}><dt>{response.label}</dt><dd>{response.value}</dd></div>)}</dl>
                  </div>}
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
                <div key={sample.id} style={{ background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: "12px", padding: "16px", marginBottom: "12px" }}>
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
                    <div style={{ marginTop: "10px", fontSize: "12.5px", background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #E3F3FF" }}>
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
