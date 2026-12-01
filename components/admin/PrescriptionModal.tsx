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

type PrescriptionTemplate = NonNullable<PrescriptionRecord["template"]>;

const TEMPLATE_STYLES: Record<PrescriptionTemplate, { label: string; accent: string; font: string }> = {
  classic: { label: "Classic", accent: "#4338CA", font: "Georgia, serif" },
  modern: { label: "Modern", accent: "#0F766E", font: "Arial, sans-serif" },
  minimal: { label: "Minimal", accent: "#334155", font: "Arial, sans-serif" },
};

function isPrescriptionLetterhead(value: unknown): value is PrescriptionLetterhead {
  if (typeof value !== "object" || value === null) return false;
  const letterhead = value as Record<string, unknown>;
  return ["clinicName", "doctorName", "qualification", "address", "phone", "footer"]
    .every((field) => typeof letterhead[field] === "string");
}

function isPrescriptionRecord(value: unknown): value is PrescriptionRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string" &&
    typeof record.patientName === "string" &&
    typeof record.patientPhone === "string" &&
    typeof record.date === "string" &&
    typeof record.diagnosis === "string" &&
    Array.isArray(record.medicines) &&
    record.medicines.every((value) => {
      if (typeof value !== "object" || value === null) return false;
      const medicine = value as Record<string, unknown>;
      return typeof medicine.id === "string" &&
        typeof medicine.name === "string" &&
        typeof medicine.potency === "string" &&
        typeof medicine.dosageSchedule === "string" &&
        typeof medicine.timing === "string" &&
        typeof medicine.duration === "string" &&
        typeof medicine.quantity === "string";
    }) &&
    typeof record.dietAdvice === "string" &&
    typeof record.followUpDate === "string" &&
    (record.followUpInstructions === undefined || typeof record.followUpInstructions === "string") &&
    (record.letterhead === undefined || isPrescriptionLetterhead(record.letterhead)) &&
    (record.template === undefined || ["classic", "modern", "minimal"].includes(String(record.template)));
}

function dateAfterClinicDays(days: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function displayDate(value: string) {
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(parsed);
}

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
  const { doctorName, clinicName } = useEntitlements();
  const [diagnosis, setDiagnosis] = useState("");
  const [dietAdvice, setDietAdvice] = useState("");
  const [followUpInstructions, setFollowUpInstructions] = useState("");
  const [prescriptionDate, setPrescriptionDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
  );
  const [followUpDate, setFollowUpDate] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDetailsId, setHistoryDetailsId] = useState("");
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
    if (!patientEmail.trim()) return;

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
            : `Could not load prescription history (${response.status}).`;
          throw new Error(message);
        }
        if (
          typeof result !== "object" ||
          result === null ||
          !("prescriptions" in result) ||
          !Array.isArray(result.prescriptions) ||
          !result.prescriptions.every(isPrescriptionRecord)
        ) {
          throw new Error("The prescription history response was invalid.");
        }
        setPrescriptionHistory(result.prescriptions);
        setHistoryEmail(patientEmail);
        const savedLetterhead = result.prescriptions.find((record) => record.letterhead)?.letterhead;
        if (savedLetterhead && !letterheadTouched.current) setLetterhead(savedLetterhead);
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") return;
        setHistoryError(error instanceof Error ? error.message : "Could not load prescription history.");
      } finally {
        if (!controller.signal.aborted) setHistoryLoading(false);
      }
    }

    void loadHistory();
    return () => controller.abort();
  }, [patientEmail]);

  const currentHistory = historyEmail === patientEmail ? prescriptionHistory : [];
  const recentPrescription = currentHistory.find((record) => record.medicines.length > 0);

  function copyPrescriptionMedicines(prescription: PrescriptionRecord) {
    if (items.length > 0 && !window.confirm("Replace the medicines already entered with these medicines?")) return;
    setItems(prescription.medicines.map((medicine, index) => ({
      ...medicine,
      id: `${prescription.id}-copy-${index + 1}`,
    })));
    setToastMessage("Medicines copied. Review each dose and quantity before saving.");
  }

  function applyPreviousPrescription(prescription: PrescriptionRecord) {
    if (items.length > 0 && !window.confirm("Replace the current prescription with this previous prescription?")) return;
    setDiagnosis(prescription.diagnosis);
    setItems(prescription.medicines.map((medicine, index) => ({
      ...medicine,
      id: `${prescription.id}-copy-${index + 1}`,
    })));
    setDietAdvice(prescription.dietAdvice);
    setFollowUpInstructions(prescription.followUpInstructions || "");
    setFollowUpDate(prescription.followUpDate);
    setTemplate(prescription.template || "classic");
    if (prescription.letterhead) {
      setLetterhead(prescription.letterhead);
      letterheadTouched.current = true;
    }
    setShowPreview(false);
    setToastMessage("Previous prescription copied. Review all details before saving.");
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
    if (
      items.length === 0 ||
      items.some((item) =>
        !item.name.trim() ||
        !item.dosageSchedule ||
        !item.timing ||
        !item.duration.trim() ||
        !item.quantity.trim()
      )
    ) {
      setToastMessage("Add at least one medicine and complete its dose, timing, duration, and quantity.");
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
      if (!saved) setToastMessage("The prescription could not be saved.");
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
    if (!items.length || !diagnosis.trim()) {
      setToastMessage("Complete the diagnosis and add medicines before sharing.");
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
        ? "WhatsApp opened with the prescription text. Attach the downloaded PDF there if needed."
        : "Allow pop-ups to open WhatsApp. Download the PDF first if you need to attach it.");
      return;
    }
    if (!patientEmail.trim()) {
      setToastMessage("Add a patient email address before sharing.");
      return;
    }
    const subject = `Prescription for ${patientName}`;
    window.location.href = `mailto:${encodeURIComponent(patientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}\n\nAttach the PDF created using Print / Download PDF.`)}`;
    setToastMessage("Email draft opened. Attach the downloaded prescription PDF before sending.");
  }

  function printPrescription() {
    setShowPreview(true);
    setShowHistory(false);
    setShowLetterheadEditor(false);
    window.setTimeout(() => window.print(), 150);
  }

  function editLetterhead() {
    setLetterheadDraft(letterhead);
    setShowLetterheadEditor(true);
  }

  function saveLetterhead() {
    if (!letterheadDraft.clinicName.trim() || !letterheadDraft.doctorName.trim()) {
      setToastMessage("Clinic name and prescriber name are required on the letterhead.");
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

  return (
    <div className="admin-drawer-overlay" role="presentation">
      <section
        className="admin-drawer-panel admin-drawer-panel-rx rx2"
        role="dialog"
        aria-modal="true"
        aria-label="Create prescription"
      >
        <header className="drawer-header">
          <div className="drawer-title-wrap">
            <span className="drawer-icon-badge" aria-hidden="true"><IconPill size={22} /></span>
            <div>
              <h3>Prescription</h3>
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
            <button type="button" onClick={onClose} className="btn-drawer-close" aria-label="Close prescription">
              <IconCross size={18} />
            </button>
          </div>
        </header>

        {patientAllergies.length > 0 && (
          <div role="alert" className="rx2-allergy-alert">
            <strong>Allergy alert:</strong> {patientAllergies.join(", ")}
          </div>
        )}

        <div className="rx2-patient-summary">
          <div>
            <span>Clinic: </span><strong>{letterhead.clinicName || clinicName}</strong>
            <span className="rx2-summary-divider" />
            <span>Prescriber: </span><strong>{letterhead.doctorName || appointment?.doctorName || doctorName}</strong>
          </div>
          <div>
            <span>Date: </span><strong>{displayDate(prescriptionDate)}</strong>
            <span className="rx2-summary-divider" />
            <span>Vitals: </span>
            <strong>
              {latestVitals
                ? `BP ${latestVitals.bpSystolic}/${latestVitals.bpDiastolic} · SpO₂ ${latestVitals.spO2}%`
                : "Not recorded"}
            </strong>
          </div>
        </div>

        <div className="rx-body">
          {recentPrescription && (
            <section className="rx2-recent-prescription">
              <div>
                <strong>{displayDate(recentPrescription.date)}</strong>
                <span>{recentPrescription.diagnosis}</span>
                <span>{recentPrescription.medicines.map((medicine) => medicine.name).join(", ")}</span>
              </div>
              <div className="rx2-recent-actions">
                <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => {
                  setShowHistory((current) => !current);
                  setHistoryDetailsId(recentPrescription.id);
                }}>
                  View
                </button>
                <button type="button" className="rx2-icon-btn" onClick={() => copyPrescriptionMedicines(recentPrescription)}>
                  <IconCopy size={14} /> Copy medicines
                </button>
              </div>
            </section>
          )}

          {(historyLoading || historyError) && (
            <div role={historyError ? "alert" : undefined} className={historyError ? "admin-alert alert-error" : "rx2-history-loading"}>
              {historyError || "Loading prescription history…"}
            </div>
          )}

          {showHistory && currentHistory.length > 0 && (
            <section className="rx2-history-panel">
              <div className="rx2-list-head">
                <h4>Prescription history</h4>
                <button type="button" className="rx2-icon-btn" onClick={() => setShowHistory(false)}>Hide</button>
              </div>
              {currentHistory.map((prescription) => (
                <article key={prescription.id} className="rx2-history-item">
                  <div className="rx2-history-line">
                    <div>
                      <strong>{displayDate(prescription.date)} · {prescription.diagnosis}</strong>
                      <div className="rx2-sub">{prescription.medicines.map((medicine) => medicine.name).join(", ")}</div>
                    </div>
                    <div className="rx2-recent-actions">
                      <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => setHistoryDetailsId(
                        historyDetailsId === prescription.id ? "" : prescription.id
                      )}>
                        View
                      </button>
                      <button type="button" className="rx2-icon-btn" onClick={() => copyPrescriptionMedicines(prescription)}>
                        <IconCopy size={14} /> Copy medicines
                      </button>
                      <button type="button" className="rx2-icon-btn" onClick={() => applyPreviousPrescription(prescription)}>
                        Use as draft
                      </button>
                    </div>
                  </div>
                  {historyDetailsId === prescription.id && (
                    <div className="rx2-history-details">
                      {prescription.medicines.map((medicine) => (
                        <div key={medicine.id}>
                          <strong>{medicine.name}{medicine.potency ? ` · ${medicine.potency}` : ""}</strong>
                          {" · "}{medicine.quantity} · {medicine.dosageSchedule} · {medicine.timing} · {medicine.duration}
                          {medicine.instructions ? ` · ${medicine.instructions}` : ""}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}

          <div className="rx2-template-bar">
            <label htmlFor="prescription-template">Template</label>
            <select
              id="prescription-template"
              className="select"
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
            <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => setShowPreview((current) => !current)}>
              {showPreview ? "Edit prescription" : "Preview"}
            </button>
          </div>

          {showPreview ? (
            <article
              className={`rx2-paper rx2-template-${template}`}
              style={{ fontFamily: templateStyle.font, borderTopColor: templateStyle.accent }}
            >
              <header className="rx2-paper-letterhead" style={{ borderColor: templateStyle.accent }}>
                <div>
                  <strong className="rx2-paper-clinic" style={{ color: templateStyle.accent }}>{letterhead.clinicName}</strong>
                  {letterhead.qualification && <div>{letterhead.qualification}</div>}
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
              {patientAllergies.length > 0 && (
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
          ) : (
            <>
              <div className="rx2-row-2" style={{ display: "grid", gap: "14px", marginBottom: "18px" }}>
                <div className="rx-field">
                  <span>Date</span>
                  <input
                    className="rx-input"
                    type="date"
                    value={prescriptionDate}
                    onChange={(event) => setPrescriptionDate(event.target.value)}
                    required
                  />
                </div>
                <div className="rx-field">
                  <span>Complaints / Diagnosis</span>
                  <input
                    className="rx-input"
                    value={diagnosis}
                    onChange={(event) => setDiagnosis(event.target.value)}
                    placeholder="e.g. Pilonidal sinus"
                    required
                  />
                </div>
              </div>

              <PrescriptionMedicineComposer
                medicineOptions={medicineOptions}
                items={items}
                onChange={setItems}
              />

              <section className="rx2-bottom">
                <div className="rx-field rx2-advice">
                  <span>General / Dietary advice</span>
                  <textarea
                    className="rx-input"
                    rows={3}
                    value={dietAdvice}
                    onChange={(event) => setDietAdvice(event.target.value)}
                    placeholder="Food, activity, precautions, or home-care advice"
                  />
                </div>
                <div className="rx2-bottom-right">
                  <div className="rx-field">
                    <span>Follow-up date</span>
                    <input
                      className="rx-input"
                      type="date"
                      value={followUpDate}
                      onChange={(event) => setFollowUpDate(event.target.value)}
                    />
                    <div className="rx2-presets">
                      {[7, 14, 30].map((days) => (
                        <button key={days} type="button" className="rx2-preset" onClick={() => setFollowUpDate(dateAfterClinicDays(days))}>
                          +{days} days
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rx-field">
                    <span>Follow-up instructions</span>
                    <textarea
                      className="rx-input"
                      rows={2}
                      value={followUpInstructions}
                      onChange={(event) => setFollowUpInstructions(event.target.value)}
                      placeholder="Return precautions, symptoms to monitor, or investigations"
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {toastMessage && (
            <div role="status" className="rx2-toast">
              <IconCheck size={16} />
              <span>{toastMessage}</span>
            </div>
          )}
        </div>

        <footer className="rx-footer">
          <button type="button" className="rx-btn rx-btn-ghost" onClick={onClose}>Close</button>
          <div className="rx-footer-actions">
            <button type="button" className="rx-btn rx-btn-outline" onClick={() => setShowPreview((current) => !current)}>
              {showPreview ? "Edit" : "Preview"}
            </button>
            <button type="button" className="rx-btn rx-btn-primary" onClick={handleSave} disabled={saving}>
              <IconCheck size={16} /> {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" className="rx-btn rx-btn-outline" onClick={printPrescription}>
              <IconDownload size={15} /> Print / Download PDF
            </button>
            <button type="button" className="rx-btn rx-btn-outline" onClick={() => triggerShare("WhatsApp")}>
              Send on WhatsApp
            </button>
            <button type="button" className="rx-btn rx-btn-primary" onClick={() => triggerShare("Email")}>
              <IconMail size={15} /> Email draft (attach PDF)
            </button>
          </div>
        </footer>

        {showLetterheadEditor && (
          <div className="rx2-lh-overlay" role="presentation">
            <section className="rx2-lh" role="dialog" aria-modal="true" aria-label="Edit prescription letterhead">
              <div className="rx2-lh-head">
                <div>
                  <h3>Edit letterhead</h3>
                  <p>These details appear on the prescription preview and are saved with the prescription.</p>
                </div>
                <button type="button" className="btn-drawer-close" onClick={() => setShowLetterheadEditor(false)} aria-label="Close letterhead editor">
                  <IconCross size={17} />
                </button>
              </div>
              <div className="rx2-lh-preview">
                <div>
                  <div className="rx2-lh-prev-name">{letterheadDraft.clinicName || clinicName}</div>
                  <div className="rx2-lh-prev-small">{letterheadDraft.qualification}</div>
                  <div className="rx2-lh-prev-small">{letterheadDraft.address}</div>
                </div>
                <div className="rx2-lh-prev-right">
                  <strong>{letterheadDraft.doctorName || doctorName}</strong>
                  {letterheadDraft.phone && <span>{letterheadDraft.phone}</span>}
                </div>
              </div>
              <div className="rx2-lh-form">
                <label className="rx-field">
                  <span>Clinic / practice name *</span>
                  <input className="rx-input" value={letterheadDraft.clinicName} onChange={(event) => updateLetterhead("clinicName", event.target.value)} maxLength={255} />
                </label>
                <label className="rx-field">
                  <span>Prescriber name *</span>
                  <input className="rx-input" value={letterheadDraft.doctorName} onChange={(event) => updateLetterhead("doctorName", event.target.value)} maxLength={255} />
                </label>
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
                  <span>Footer / additional note</span>
                  <textarea className="rx-input" rows={2} value={letterheadDraft.footer} onChange={(event) => updateLetterhead("footer", event.target.value)} maxLength={1000} />
                </label>
              </div>
              <p className="rx2-lh-note">To reuse this letterhead, save a prescription; it is retained with that prescription’s history.</p>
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
