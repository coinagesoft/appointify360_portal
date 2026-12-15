"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Appointment,
  MedicineInventoryItem,
  PrescriptionLetterhead,
  PrescriptionRecord,
  PrescriptionMedicineItem,
  VitalsRecord,
} from "./types";
import { useEntitlements } from "@/lib/entitlements-context";
import {
  IconCheck,
  IconCopy,
  IconCross,
  IconDownload,
  IconMail,
  IconPencil,
  IconPill,
} from "./AdminIcons";
import PrescriptionMedicineComposer from "./PrescriptionMedicineComposer";
import "./prescription.css";

type PrescriptionTemplate = NonNullable<PrescriptionRecord["template"]>;

const TEMPLATE_STYLES: Record<PrescriptionTemplate, { label: string; accent: string; font: string }> = {
  classic: { label: "Classic", accent: "#4338CA", font: "Georgia, serif" },
  modern: { label: "Modern", accent: "#0F766E", font: "Arial, sans-serif" },
  minimal: { label: "Minimal", accent: "#334155", font: "Arial, sans-serif" },
};

const FOLLOW_UP_PRESETS: { days: number; label: string }[] = [
  { days: 3, label: "3 days" },
  { days: 5, label: "5 days" },
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 21, label: "3 weeks" },
  { days: 30, label: "1 month" },
];

/* ---------- helpers ---------- */

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function uid() {
  return `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isPrescriptionLetterhead(value: unknown): value is PrescriptionLetterhead {
  if (typeof value !== "object" || value === null) return false;
  const letterhead = value as Record<string, unknown>;
  return ["clinicName", "doctorName", "qualification", "address", "phone", "footer"]
    .every((field) => typeof letterhead[field] === "string");
}

/** Repairs incomplete old records instead of rejecting them. */
function normalizePrescription(value: unknown): PrescriptionRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !Array.isArray(record.medicines)) return null;

  const medicines = record.medicines
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => ({
      ...item,
      id: str(item.id) || uid(),
      name: str(item.name),
      potency: str(item.potency),
      dosageSchedule: str(item.dosageSchedule),
      timing: str(item.timing),
      duration: str(item.duration),
      quantity: str(item.quantity),
      instructions: typeof item.instructions === "string" ? item.instructions : undefined,
    }) as unknown as PrescriptionMedicineItem)
    .filter((item) => item.name.trim());

  return {
    ...(record as unknown as PrescriptionRecord),
    patientName: str(record.patientName),
    patientPhone: str(record.patientPhone),
    date: str(record.date),
    diagnosis: str(record.diagnosis),
    medicines,
    dietAdvice: str(record.dietAdvice),
    followUpDate: str(record.followUpDate),
    followUpInstructions: typeof record.followUpInstructions === "string" ? record.followUpInstructions : undefined,
    letterhead: isPrescriptionLetterhead(record.letterhead) ? record.letterhead : undefined,
    template: ["classic", "modern", "minimal"].includes(String(record.template))
      ? (record.template as PrescriptionTemplate)
      : undefined,
  };
}

function todayInClinic() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function dateAfterClinicDays(days: number) {
  const [year, month, day] = todayInClinic().split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function daysBetween(from: string, to: string) {
  const a = new Date(`${from}T12:00:00Z`).getTime();
  const b = new Date(`${to}T12:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function displayDate(value: string) {
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(parsed);
}

function medicineKey(medicine: PrescriptionMedicineItem) {
  return `${medicine.name.trim().toLowerCase()}|${medicine.potency.trim().toLowerCase()}`;
}

/* ---------- component ---------- */

interface PrescriptionModalProps {
  appointment?: Appointment | null;
  patientName?: string;
  patientPhone?: string;
  patientEmail?: string;
  patientAge?: number;
  patientGender?: string;
  patientAllergies?: string[];
  latestVitals?: VitalsRecord;
  medicineOptions: MedicineInventoryItem[];
  onClose: () => void;
  onSave: (prescription: PrescriptionRecord) => Promise<boolean>;
}

export default function PrescriptionModal({
  appointment,
  patientName = appointment?.patientName || "",
  patientPhone = appointment?.patientPhone || "",
  patientEmail = appointment?.patientEmail || "",
  patientAge = appointment?.patientAge || 0,
  patientGender = appointment?.patientGender || "Not recorded",
  patientAllergies = [],
  latestVitals,
  medicineOptions,
  onClose,
  onSave,
}: PrescriptionModalProps) {
  const { doctorName, clinicName, hasFeature } = useEntitlements();
  const [diagnosis, setDiagnosis] = useState(appointment?.reason || "");
  const [dietAdvice, setDietAdvice] = useState("");
  const [followUpInstructions, setFollowUpInstructions] = useState("");
  const [prescriptionDate, setPrescriptionDate] = useState(() => todayInClinic());
  const [followUpDate, setFollowUpDate] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [showLetterheadEditor, setShowLetterheadEditor] = useState(false);
  const [template, setTemplate] = useState<PrescriptionTemplate>("classic");
  const [letterhead, setLetterhead] = useState<PrescriptionLetterhead>({
    clinicName,
    doctorName,
    qualification: "",
    address: "",
    phone: "",
    footer: "",
  });
  const [letterheadDraft, setLetterheadDraft] = useState<PrescriptionLetterhead>({
    clinicName,
    doctorName,
    qualification: "",
    address: "",
    phone: "",
    footer: "",
  });
  const [prescriptionHistory, setPrescriptionHistory] = useState<PrescriptionRecord[]>([]);
  const [historyEmail, setHistoryEmail] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<PrescriptionMedicineItem[]>([]);
  const letterheadTouched = useRef(false);

  useEffect(() => {
    setDiagnosis((current) => current || appointment?.reason || "");
  }, [appointment?.id, appointment?.reason]);

  // Messages disappear by themselves
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Load this patient's earlier prescriptions
  useEffect(() => {
    if (!patientEmail.trim()) {
      setPrescriptionHistory([]);
      setHistoryEmail("");
      return;
    }

    const controller = new AbortController();
    async function loadHistory() {
      setHistoryLoading(true);
      setHistoryError("");
      setHistoryEmail("");
      try {
        const response = await fetch(`/api/admin/prescriptions?patientEmail=${encodeURIComponent(patientEmail)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message = typeof result === "object" && result !== null && "error" in result &&
            typeof result.error === "string"
            ? result.error
            : `Could not load earlier prescriptions (${response.status}).`;
          throw new Error(message);
        }
        if (
          typeof result !== "object" ||
          result === null ||
          !("prescriptions" in result) ||
          !Array.isArray(result.prescriptions)
        ) {
          throw new Error("The earlier prescriptions could not be read.");
        }
        const records = (result.prescriptions as unknown[])
          .map(normalizePrescription)
          .filter((record): record is PrescriptionRecord => record !== null);
        setPrescriptionHistory(records);
        setHistoryEmail(patientEmail);
        const savedLetterhead = records.find((record) => record.letterhead)?.letterhead;
        if (savedLetterhead && !letterheadTouched.current) setLetterhead(savedLetterhead);
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") return;
        setHistoryError(error instanceof Error ? error.message : "Could not load earlier prescriptions.");
      } finally {
        if (!controller.signal.aborted) setHistoryLoading(false);
      }
    }

    void loadHistory();
    return () => controller.abort();
  }, [patientEmail]);

  const currentHistory = historyEmail === patientEmail
    ? prescriptionHistory.filter((record) => record.medicines.length > 0)
    : [];
  const visibleHistory = showAllHistory ? currentHistory : currentHistory.slice(0, 1);

  /* ---------- copy from old prescriptions ---------- */

  function isAdded(medicine: PrescriptionMedicineItem) {
    return items.some((item) => medicineKey(item) === medicineKey(medicine));
  }

  // Adds medicines; skips ones already in the list. No pop-ups.
  function addMedicines(medicines: PrescriptionMedicineItem[]) {
    const existing = new Set(items.map(medicineKey));
    const fresh = medicines.filter((medicine) => !existing.has(medicineKey(medicine)));
    if (fresh.length === 0) {
      setToastMessage("These medicines are already in this prescription.");
      return;
    }
    setItems((current) => [...current, ...fresh.map((medicine) => ({ ...medicine, id: uid() }))]);
    setToastMessage(
      fresh.length === 1
        ? `${fresh[0].name} added. Please check the dose and quantity.`
        : `${fresh.length} medicines added. Please check the dose and quantity.`
    );
  }

  // Copies everything. The old follow-up date is in the past, so the same gap
  // (for example 7 days) is counted from today.
  function useAsNewPrescription(prescription: PrescriptionRecord) {
    if (
      (items.length > 0 || diagnosis.trim() || dietAdvice.trim()) &&
      !window.confirm("This will replace what you have already typed. Continue?")
    ) return;
    setDiagnosis(prescription.diagnosis);
    setItems(prescription.medicines.map((medicine) => ({ ...medicine, id: uid() })));
    setDietAdvice(prescription.dietAdvice);
    setFollowUpInstructions(prescription.followUpInstructions || "");
    const gap = prescription.followUpDate ? daysBetween(prescription.date, prescription.followUpDate) : 0;
    setFollowUpDate(gap > 0 ? dateAfterClinicDays(gap) : "");
    setTemplate(prescription.template || "classic");
    if (prescription.letterhead) {
      setLetterhead(prescription.letterhead);
      letterheadTouched.current = true;
    }
    setShowPreview(false);
    setToastMessage("Old prescription copied. Please check everything before saving.");
  }

  /* ---------- save / share ---------- */

  function handleClose() {
    if (items.length > 0 && !window.confirm("Close without saving this prescription?")) return;
    onClose();
  }

  async function handleSave() {
    if (!patientName.trim() || !patientPhone.trim() || !patientEmail.trim() || !diagnosis.trim()) {
      setToastMessage("Patient name, phone, email, and diagnosis are required.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prescriptionDate)) {
      setToastMessage("Enter a valid prescription date.");
      return;
    }
    if (items.length === 0) {
      setToastMessage("Add at least one medicine.");
      return;
    }
    const incomplete = items.find((item) =>
      !item.name.trim() ||
      !item.dosageSchedule ||
      !item.timing ||
      !item.duration.trim() ||
      !item.quantity.trim()
    );
    if (incomplete) {
      setToastMessage(`Please fill dose, food, duration and quantity for ${incomplete.name || "every medicine"}.`);
      return;
    }
    const unclearPotency = items.find((item) => /[,/|;]/.test(item.potency));
    if (unclearPotency) {
      setToastMessage(`Please choose one potency for ${unclearPotency.name}.`);
      return;
    }
    if (saving) return;

    setSaving(true);
    const prescription: PrescriptionRecord = {
      id: "",
      appointmentId: appointment?.id || undefined,
      patientName,
      patientPhone,
      patientEmail,
      patientAge,
      patientGender,
      doctorName: letterhead.doctorName || appointment?.doctorName || doctorName,
      date: prescriptionDate,
      diagnosis: diagnosis.trim(),
      medicines: items,
      dietAdvice: dietAdvice.trim(),
      followUpDate,
      followUpInstructions: followUpInstructions.trim(),
      letterhead,
      template,
    };

    try {
      const saved = await onSave(prescription);
      if (!saved) setToastMessage("The prescription could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function prescriptionText() {
    const medicineText = items.map((item) =>
      `${item.name}${item.potency ? ` (${item.potency})` : ""}: ${item.dosageSchedule}, ${item.timing}, ${item.duration}, Qty ${item.quantity}${item.instructions ? ` — ${item.instructions}` : ""}`
    ).join("\n");
    return [
      `Prescription for ${patientName}`,
      `Date: ${displayDate(prescriptionDate)}`,
      `Diagnosis: ${diagnosis || "Not entered"}`,
      medicineText ? `Medicines:\n${medicineText}` : "",
      dietAdvice ? `Advice: ${dietAdvice}` : "",
      followUpInstructions ? `Follow-up: ${followUpInstructions}` : "",
      followUpDate ? `Follow-up date: ${displayDate(followUpDate)}` : "",
      `Prescriber: ${letterhead.doctorName || doctorName}`,
      `Clinic: ${letterhead.clinicName || clinicName}`,
    ].filter(Boolean).join("\n\n");
  }

  function triggerShare(platform: "WhatsApp" | "Email") {
    setShareOpen(false);
    if (!items.length || !diagnosis.trim()) {
      setToastMessage("Add the diagnosis and at least one medicine before sharing.");
      return;
    }
    const body = prescriptionText();
    if (platform === "WhatsApp") {
      let phone = patientPhone.replace(/\D/g, "");
      if (phone.length === 10) phone = `91${phone}`;
      if (!phone) {
        setToastMessage("Add a valid patient phone number before sharing.");
        return;
      }
      const opened = window.open(`https://wa.me/${phone}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
      setToastMessage(opened
        ? "WhatsApp opened. Attach the PDF there if needed."
        : "Please allow pop-ups to open WhatsApp.");
      return;
    }
    if (!patientEmail.trim()) {
      setToastMessage("Add a patient email address before sharing.");
      return;
    }
    const subject = `Prescription for ${patientName}`;
    window.location.href = `mailto:${patientEmail.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}\n\nAttach the PDF created using Print / Save as PDF.`)}`;
    setToastMessage("Email opened. Attach the PDF before sending.");
  }

  function printPrescription() {
    setShareOpen(false);
    setShowPreview(true);
    setShowLetterheadEditor(false);
    window.setTimeout(() => window.print(), 200);
  }

  /* ---------- letterhead ---------- */

  function editLetterhead() {
    setLetterheadDraft(letterhead);
    setShowLetterheadEditor(true);
  }

  function saveLetterhead() {
    if (!letterheadDraft.clinicName.trim() || !letterheadDraft.doctorName.trim()) {
      setToastMessage("Clinic name and doctor name are required on the letterhead.");
      return;
    }
    const nextLetterhead = {
      ...letterheadDraft,
      clinicName: letterheadDraft.clinicName.trim(),
      doctorName: letterheadDraft.doctorName.trim(),
      qualification: letterheadDraft.qualification.trim(),
      address: letterheadDraft.address.trim(),
      phone: letterheadDraft.phone.trim(),
      footer: letterheadDraft.footer.trim(),
    };
    setLetterhead(nextLetterhead);
    letterheadTouched.current = true;
    setShowLetterheadEditor(false);
    setToastMessage("Letterhead updated. It will be saved with this prescription.");
  }

  function updateLetterhead(field: keyof PrescriptionLetterhead, value: string) {
    setLetterheadDraft((current) => ({ ...current, [field]: value }));
  }

  const templateStyle = TEMPLATE_STYLES[template];

  /* ---------- last-visit card ---------- */

  function renderPrevious(prescription: PrescriptionRecord, index: number) {
    return (
      <div key={prescription.id} className="rxm-prev-item">
        <div className="rxm-prev-top">
          <div className="rxm-prev-title">
            <strong>{index === 0 ? "Last visit" : "Earlier"} · {displayDate(prescription.date)}</strong>
            {prescription.diagnosis && <span>{prescription.diagnosis}</span>}
          </div>
          <div className="rxm-prev-actions">
            <button type="button" className="rxm-btn-green" onClick={() => addMedicines(prescription.medicines)}>
              <IconCopy size={14} /> Add all
            </button>
            <button type="button" className="rxm-btn-soft" onClick={() => useAsNewPrescription(prescription)}>
              Copy everything
            </button>
          </div>
        </div>
        <div className="rxm-chips">
          {prescription.medicines.map((medicine) => {
            const added = isAdded(medicine);
            return (
              <button
                key={medicine.id}
                type="button"
                className={`rxm-chip${added ? " added" : ""}`}
                disabled={added}
                onClick={() => addMedicines([medicine])}
                title={added ? "Already added" : "Add only this medicine"}
              >
                <b>{added ? "✓ " : "+ "}{medicine.name}{medicine.potency ? ` ${medicine.potency}` : ""}</b>
                <small>{[medicine.dosageSchedule, medicine.duration].filter(Boolean).join(" · ")}</small>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---------- UI ---------- */

  return (
    <div className="admin-drawer-overlay" role="presentation">
      <style>{`
        .rxm { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(270px, 1fr); gap: 18px; align-items: start; }
        .rxm-main, .rxm-side { min-width: 0; }
        .rxm-main { display: flex; flex-direction: column; gap: 12px; }
        .rxm-side { display: flex; flex-direction: column; gap: 12px; background: #F8F9FF; border: 1px solid #E2E5F8; border-radius: 14px; padding: 14px; }
        .rxm-lab { display: block; font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px; text-transform: uppercase; letter-spacing: .03em; }
        .rxm-in { width: 100%; height: 40px; padding: 0 12px; font-size: 14px; border: 1.5px solid #E2E5F8; border-radius: 10px; background: #fff; outline: none; box-sizing: border-box; font-family: inherit; }
        .rxm-in:focus { border-color: #4338CA; box-shadow: 0 0 0 3px rgba(67,56,202,.10); }
        textarea.rxm-in { height: auto; padding: 9px 12px; resize: vertical; }
        .rxm-diag .rxm-in { height: 44px; font-size: 15px; }

        .rxm-who { display: flex; flex-direction: column; font-size: 12.5px; color: #64748b; line-height: 1.35; padding-bottom: 10px; border-bottom: 1px dashed #D8DCFA; }
        .rxm-who strong { color: #1e293b; font-size: 13.5px; }
        .rxm-vitals { margin-top: 4px; font-size: 12px; color: #4338CA; font-weight: 600; }
        .rxm-presets { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .rxm-preset { padding: 5px 10px; border-radius: 999px; border: 1.5px solid #D8DCFA; background: #fff; font-size: 12px; font-weight: 600; color: #3730A3; cursor: pointer; }
        .rxm-preset:hover { background: #EEF0FF; }
        .rxm-preset.on { background: #4338CA; border-color: #4338CA; color: #fff; }

        .rxm-prev { border: 1px solid #D8DCFA; background: #F8F9FF; border-radius: 14px; padding: 10px 12px; }
        .rxm-prev-item + .rxm-prev-item { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #D8DCFA; }
        .rxm-prev-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        .rxm-prev-title { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 13.5px; }
        .rxm-prev-title span { color: #64748b; font-size: 12.5px; }
        .rxm-prev-actions { display: flex; gap: 8px; }
        .rxm-btn-green { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 9px; border: none; background: #16A34A; color: #fff; font-weight: 700; font-size: 13px; cursor: pointer; }
        .rxm-btn-green:hover { background: #15803D; }
        .rxm-btn-soft { padding: 7px 12px; border-radius: 9px; border: 1.5px solid #C7CCF5; background: #fff; color: #3730A3; font-weight: 600; font-size: 12.5px; cursor: pointer; }
        .rxm-btn-soft:hover { background: #EEF0FF; }
        .rxm-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .rxm-chip { display: inline-flex; align-items: baseline; gap: 8px; padding: 5px 10px; border-radius: 9px; border: 1.5px dashed #A5ADF0; background: #fff; cursor: pointer; font-size: 12.5px; }
        .rxm-chip:hover { background: #EEF0FF; border-style: solid; }
        .rxm-chip small { color: #64748b; font-size: 11px; }
        .rxm-chip.added { border: 1.5px solid #16A34A; background: #F0FDF4; cursor: default; }
        .rxm-link { background: none; border: none; color: #4338CA; font-weight: 600; font-size: 12.5px; cursor: pointer; padding: 6px 0 0; }
        .rxm-hint { margin: 0; font-size: 12.5px; color: #64748b; }

        .rxm-previewbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin-bottom: 12px; }
        .rxm-previewbar label { font-size: 12.5px; font-weight: 700; color: #475569; }
        .rxm-previewbar select { height: 38px; padding: 0 10px; border: 1.5px solid #E2E5F8; border-radius: 10px; background: #fff; }

        .rxm-share-wrap { position: relative; display: inline-block; }
        .rxm-share-backdrop { position: fixed; inset: 0; z-index: 140; }
        .rxm-share-menu { position: absolute; z-index: 141; bottom: calc(100% + 8px); right: 0; min-width: 230px; background: #fff; border: 1px solid #D8DCFA; border-radius: 12px; box-shadow: 0 14px 34px rgba(15,23,42,.18); padding: 6px; }
        .rxm-share-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: none; background: transparent; border-radius: 8px; font-size: 14px; font-weight: 600; color: #1e293b; text-align: left; cursor: pointer; }
        .rxm-share-item:hover { background: #EEF0FF; }

        .rxm-toast { position: fixed; z-index: 150; left: 50%; bottom: 104px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: min(560px, 90vw); padding: 11px 16px; border-radius: 12px; background: #1e293b; color: #fff; font-size: 13.5px; box-shadow: 0 12px 30px rgba(15,23,42,.3); }

        @media (max-width: 1200px) { .rxm { grid-template-columns: 1fr; } }
        @media print {
          body * { visibility: hidden !important; }
          .rx2-paper, .rx2-paper * { visibility: visible !important; }
          .rx2-paper { position: absolute !important; left: 0; top: 0; width: 100%; box-shadow: none !important; }
        }
      `}</style>

      <section
        className="admin-drawer-panel admin-drawer-panel-rx rx2"
        role="dialog"
        aria-modal="true"
        aria-label="Create prescription"
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            void handleSave();
          }
        }}
      >
        <header className="drawer-header">
          <div className="drawer-title-wrap">
            <span className="drawer-icon-badge" aria-hidden="true"><IconPill size={22} /></span>
            <div>
              <h3>New Prescription</h3>
              <p className="drawer-subtitle">
                <strong>{patientName}</strong>
                {patientAge ? ` · Age ${patientAge}` : ""}
                {patientGender && patientGender !== "Not recorded" ? ` · ${patientGender}` : ""}
                {patientPhone ? ` · ${patientPhone}` : ""}
              </p>
            </div>
          </div>
          <div className="rx2-head-right">
            <button type="button" className="rx2-lh-btn" onClick={editLetterhead}>
              <IconPencil size={14} /> Edit letterhead
            </button>
            <button type="button" onClick={handleClose} className="btn-drawer-close" aria-label="Close prescription">
              <IconCross size={18} />
            </button>
          </div>
        </header>

        {hasFeature("emr_history") && patientAllergies.length > 0 && (
          <div role="alert" className="rx2-allergy-alert">
            <strong>Allergy alert:</strong> {patientAllergies.join(", ")}
          </div>
        )}

        <div className="rx-body">
          {showPreview ? (
            <>
              <div className="rxm-previewbar">
                <label htmlFor="prescription-template">Design</label>
                <select
                  id="prescription-template"
                  value={template}
                  onChange={(event) => {
                    if (event.target.value === "modern" || event.target.value === "minimal") {
                      setTemplate(event.target.value);
                    } else {
                      setTemplate("classic");
                    }
                  }}
                >
                  {Object.entries(TEMPLATE_STYLES).map(([key, value]) => (
                    <option key={key} value={key}>{value.label}</option>
                  ))}
                </select>
                <button type="button" className="rxm-btn-soft" onClick={() => setShowPreview(false)}>
                  Back to editing
                </button>
              </div>

              <article
                className={`rx2-paper rx2-template-${template}`}
                style={{ fontFamily: templateStyle.font, borderTopColor: templateStyle.accent }}
              >
                <header className="rx2-paper-letterhead" style={{ borderColor: templateStyle.accent }}>
                  <div>
                    <strong className="rx2-paper-clinic" style={{ color: templateStyle.accent }}>{letterhead.clinicName}</strong>
                    {letterhead.address && <div>{letterhead.address}</div>}
                    {letterhead.phone && <div>Phone: {letterhead.phone}</div>}
                  </div>
                  <div className="rx2-paper-doctor">
                    <strong>{letterhead.doctorName}</strong>
                    {letterhead.qualification && <span>{letterhead.qualification}</span>}
                  </div>
                </header>
                <div className="rx2-paper-patient">
                  <div><strong>Patient</strong><span>{patientName}</span></div>
                  <div><strong>Age / Gender</strong><span>{patientAge || "—"} / {patientGender}</span></div>
                  <div><strong>Phone</strong><span>{patientPhone || "—"}</span></div>
                  <div><strong>Date</strong><span>{displayDate(prescriptionDate)}</span></div>
                </div>
                {hasFeature("emr_history") && patientAllergies.length > 0 && (
                  <div className="rx2-paper-allergies"><strong>Allergies:</strong> {patientAllergies.join(", ")}</div>
                )}
                <section className="rx2-paper-diagnosis">
                  <strong>Complaints / Diagnosis</strong>
                  <p>{diagnosis || "—"}</p>
                </section>
                <div className="rx2-table-wrap">
                  <table className="rx2-table">
                    <thead>
                      <tr><th>#</th><th>Medicine</th><th>Qty</th><th>Dose</th><th>Food</th><th>Duration</th></tr>
                    </thead>
                    <tbody>
                      {items.map((medicine, index) => (
                        <tr key={medicine.id}>
                          <td>{index + 1}</td>
                          <td>
                            <strong>{medicine.name}</strong>
                            {medicine.potency && <span className="rx2-potency-tag">{medicine.potency}</span>}
                            {medicine.instructions && <div className="rx2-sub">{medicine.instructions}</div>}
                          </td>
                          <td>{medicine.quantity}</td>
                          <td>{medicine.dosageSchedule}</td>
                          <td>{medicine.timing}</td>
                          <td>{medicine.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="rx2-paper-bottom">
                  {dietAdvice && <div><strong>Advice</strong><p>{dietAdvice}</p></div>}
                  {followUpInstructions && <div><strong>Follow-up instructions</strong><p>{followUpInstructions}</p></div>}
                  {followUpDate && <div><strong>Review on</strong><p>{displayDate(followUpDate)}</p></div>}
                </div>
                <footer className="rx2-paper-signature">
                  <span>{letterhead.footer}</span>
                  <strong>{letterhead.doctorName}</strong>
                  <small>Signature / Seal</small>
                </footer>
              </article>
            </>
          ) : (
            <div className="rxm">
              {/* ===== Left: the work ===== */}
              <div className="rxm-main">
                <div className="rxm-diag">
                  <label className="rxm-lab" htmlFor="rx-diagnosis">Complaints / Diagnosis *</label>
                  <input
                    id="rx-diagnosis"
                    className="rxm-in"
                    value={diagnosis}
                    onChange={(event) => setDiagnosis(event.target.value)}
                    placeholder="e.g. Piles, Acidity, Fever"
                    required
                  />
                </div>

                {(historyLoading || historyError || currentHistory.length > 0) && (
                  <section className="rxm-prev">
                    {historyLoading && <p className="rxm-hint">Looking for earlier prescriptions…</p>}
                    {historyError && <div role="alert" className="admin-alert alert-error">{historyError}</div>}
                    {currentHistory.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="rxm-prev-toggle"
                          aria-expanded={showHistory}
                          onClick={() => setShowHistory((current) => !current)}
                        >
                          <span className="rxm-prev-toggle-text">
                            <strong>Previous prescriptions</strong>
                            <span>
                              Last visit {displayDate(currentHistory[0].date)}
                              {currentHistory[0].diagnosis ? ` · ${currentHistory[0].diagnosis}` : ""}
                            </span>
                          </span>
                          <svg
                            className={`rxm-prev-chevron${showHistory ? " open" : ""}`}
                            width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"
                          >
                            <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        {showHistory && (
                          <div className="rxm-prev-body">
                            {visibleHistory.map(renderPrevious)}
                            {currentHistory.length > 1 && (
                              <button type="button" className="rxm-link" onClick={() => setShowAllHistory((current) => !current)}>
                                {showAllHistory ? "Show only the last visit" : `Show older visits (${currentHistory.length - 1})`}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </section>
                )}

                <PrescriptionMedicineComposer
                  medicineOptions={medicineOptions}
                  items={items}
                  onChange={setItems}
                  autoFocus={Boolean(diagnosis.trim())}
                />
              </div>

              {/* ===== Right: advice and follow-up ===== */}
              <aside className="rxm-side">
                <div className="rxm-who">
                  <strong>{letterhead.clinicName || clinicName}</strong>
                  <span>{letterhead.doctorName || appointment?.doctorName || doctorName}</span>
                  {hasFeature("emr_vitals") && (
                    <span className="rxm-vitals">
                      {latestVitals
                        ? `BP ${latestVitals.bpSystolic}/${latestVitals.bpDiastolic} · SpO₂ ${latestVitals.spO2}%`
                        : "Vitals: not recorded"}
                    </span>
                  )}
                </div>

                <div>
                  <label className="rxm-lab" htmlFor="rx-date">Date</label>
                  <input
                    id="rx-date"
                    className="rxm-in"
                    type="date"
                    value={prescriptionDate}
                    onChange={(event) => setPrescriptionDate(event.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="rxm-lab" htmlFor="rx-advice">Advice for the patient</label>
                  <textarea
                    id="rx-advice"
                    className="rxm-in"
                    rows={4}
                    value={dietAdvice}
                    onChange={(event) => setDietAdvice(event.target.value)}
                    placeholder="Diet, rest, precautions…"
                  />
                </div>

                <div>
                  <label className="rxm-lab" htmlFor="rx-followup">Come back on</label>
                  <input
                    id="rx-followup"
                    className="rxm-in"
                    type="date"
                    value={followUpDate}
                    onChange={(event) => setFollowUpDate(event.target.value)}
                  />
                  <div className="rxm-presets">
                    {FOLLOW_UP_PRESETS.map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        className={`rxm-preset${followUpDate === dateAfterClinicDays(preset.days) ? " on" : ""}`}
                        onClick={() => setFollowUpDate(dateAfterClinicDays(preset.days))}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="rxm-lab" htmlFor="rx-followup-note">Follow-up note</label>
                  <textarea
                    id="rx-followup-note"
                    className="rxm-in"
                    rows={2}
                    value={followUpInstructions}
                    onChange={(event) => setFollowUpInstructions(event.target.value)}
                    placeholder="e.g. Come earlier if pain increases"
                  />
                </div>
              </aside>
            </div>
          )}
        </div>

        {toastMessage && (
          <div role="status" className="rxm-toast">
            <IconCheck size={16} />
            <span>{toastMessage}</span>
          </div>
        )}

        <footer className="rx-footer">
          <button type="button" className="rx-btn rx-btn-ghost" onClick={handleClose}>Close</button>
          <div className="rx-footer-actions">
            <button type="button" className="rx-btn rx-btn-outline" onClick={() => setShowPreview((current) => !current)}>
              {showPreview ? "Back to editing" : "Preview"}
            </button>

            <span className="rxm-share-wrap">
              <button type="button" className="rx-btn rx-btn-outline" onClick={() => setShareOpen((current) => !current)} aria-expanded={shareOpen}>
                Share / Print ▴
              </button>
              {shareOpen && (
                <>
                  <div className="rxm-share-backdrop" onClick={() => setShareOpen(false)} />
                  <div className="rxm-share-menu" role="menu">
                    <button type="button" role="menuitem" className="rxm-share-item" onClick={printPrescription}>
                      <IconDownload size={16} /> Print / Save as PDF
                    </button>
                    <button type="button" role="menuitem" className="rxm-share-item" onClick={() => triggerShare("WhatsApp")}>
                      Send on WhatsApp
                    </button>
                    <button type="button" role="menuitem" className="rxm-share-item" onClick={() => triggerShare("Email")}>
                      <IconMail size={16} /> Email patient
                    </button>
                  </div>
                </>
              )}
            </span>

            <button type="button" className="rx-btn rx-btn-primary" onClick={handleSave} disabled={saving} title="Ctrl + Enter">
              <IconCheck size={16} /> {saving ? "Saving…" : "Save prescription"}
            </button>
          </div>
        </footer>

        {showLetterheadEditor && (
          <div className="rx2-lh-overlay" role="presentation">
            <section className="rx2-lh" role="dialog" aria-modal="true" aria-label="Edit prescription letterhead">
              <div className="rx2-lh-head">
                <div>
                  <h3>Edit letterhead</h3>
                  <p>Update the clinic and prescriber details shown on every prescription.</p>
                </div>
                <button type="button" className="btn-drawer-close" onClick={() => setShowLetterheadEditor(false)} aria-label="Close letterhead editor">
                  <IconCross size={17} />
                </button>
              </div>
              <div className="rx2-lh-preview">
                <span className="rx2-lh-preview-label">Prescription header preview</span>
                <div>
                  <div className="rx2-lh-prev-name">{letterheadDraft.clinicName || clinicName}</div>
                  <div className="rx2-lh-prev-small">{letterheadDraft.address}</div>
                </div>
                <div className="rx2-lh-prev-right">
                  <strong>{letterheadDraft.doctorName || doctorName}</strong>
                  {letterheadDraft.qualification && <span>{letterheadDraft.qualification}</span>}
                  {letterheadDraft.phone && <span>{letterheadDraft.phone}</span>}
                </div>
              </div>
              <div className="rx2-lh-form">
                <div className="rx2-lh-section-label">Practice details</div>
                <label className="rx-field">
                  <span>Clinic name *</span>
                  <input className="rx-input" value={letterheadDraft.clinicName} onChange={(event) => updateLetterhead("clinicName", event.target.value)} maxLength={255} />
                </label>
                <label className="rx-field">
                  <span>Doctor name *</span>
                  <input className="rx-input" value={letterheadDraft.doctorName} onChange={(event) => updateLetterhead("doctorName", event.target.value)} maxLength={255} />
                </label>
                <div className="rx2-lh-section-label rx2-lh-section-spaced">Contact and print details</div>
                <label className="rx-field">
                  <span>Qualification</span>
                  <input className="rx-input" value={letterheadDraft.qualification} onChange={(event) => updateLetterhead("qualification", event.target.value)} maxLength={255} />
                </label>
                <label className="rx-field">
                  <span>Contact phone</span>
                  <input className="rx-input" value={letterheadDraft.phone} onChange={(event) => updateLetterhead("phone", event.target.value)} maxLength={64} />
                </label>
                <label className="rx-field rx2-lh-wide">
                  <span>Clinic address</span>
                  <textarea className="rx-input" rows={2} value={letterheadDraft.address} onChange={(event) => updateLetterhead("address", event.target.value)} maxLength={1000} />
                </label>
                <label className="rx-field rx2-lh-wide">
                  <span>Footer note</span>
                  <textarea className="rx-input" rows={2} value={letterheadDraft.footer} onChange={(event) => updateLetterhead("footer", event.target.value)} maxLength={1000} />
                </label>
              </div>
              <p className="rx2-lh-note">The letterhead is remembered once you save a prescription, and reused next time.</p>
              <div className="rx2-lh-foot">
                <button type="button" className="rx-btn rx-btn-ghost" onClick={() => setShowLetterheadEditor(false)}>Cancel</button>
                <div className="rx2-lh-foot-right">
                  <button type="button" className="rx-btn rx-btn-primary" onClick={saveLetterhead}>Apply letterhead</button>
                </div>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
