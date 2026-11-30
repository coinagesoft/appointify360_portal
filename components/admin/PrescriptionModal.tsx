"use client";

import React, { useState } from "react";
import { Appointment, PrescriptionRecord, PrescriptionMedicineItem } from "./types";
import { initialMedicines } from "@/fixtures/dashboard";
import { useEntitlements } from "@/lib/entitlements-context";
import { IconCross, IconPlus, IconTrash, IconFileText, IconCheck, IconShare, IconPhone } from "./AdminIcons";

interface PrescriptionModalProps {
  appointment?: Appointment | null;
  patientName?: string;
  patientPhone?: string;
  patientAge?: number;
  patientGender?: string;
  onClose: () => void;
  onSave: (prescription: PrescriptionRecord) => void;
}

export default function PrescriptionModal({
  appointment,
  patientName = appointment?.patientName || "Aarav Mehta",
  patientPhone = appointment?.patientPhone || "9876543210",
  patientAge = appointment?.patientAge || 34,
  patientGender = appointment?.patientGender || "Male",
  onClose,
  onSave,
}: PrescriptionModalProps) {
  const { doctorName, clinicName } = useEntitlements();

  const [diagnosis, setDiagnosis] = useState("Acute tension headache & mild viral rhinitis");
  const [dietAdvice, setDietAdvice] = useState("Drink plenty of warm fluids. Low salt intake. Steam inhalation twice daily.");
  const [followUpDate, setFollowUpDate] = useState("2026-12-04");
  const [showPreview, setShowPreview] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const [items, setItems] = useState<PrescriptionMedicineItem[]>([
    {
      id: "med-1",
      name: "Paracetamol",
      potency: "500 mg",
      dosageSchedule: "1-0-1",
      timing: "After food",
      duration: "5 days",
      quantity: "10 tablets",
      instructions: "Take with full glass of water after food",
    },
    {
      id: "med-2",
      name: "Cetirizine Hydrochloride",
      potency: "10 mg",
      dosageSchedule: "0-0-1",
      timing: "After food",
      duration: "5 days",
      quantity: "5 tablets",
      instructions: "Take at bedtime",
    },
  ]);

  function addMedicineRow() {
    setItems((prev) => [
      ...prev,
      {
        id: `med-${Date.now()}`,
        name: "Pantoprazole",
        potency: "40 mg",
        dosageSchedule: "1-0-0",
        timing: "Before food",
        duration: "7 days",
        quantity: "7 tablets",
        instructions: "Take 30 mins before breakfast",
      },
    ]);
  }

  function updateMedicine(index: number, field: keyof PrescriptionMedicineItem, value: string) {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  function removeMedicine(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSave() {
    const rx: PrescriptionRecord = {
      id: `RX-${Math.floor(1000 + Math.random() * 9000)}`,
      appointmentId: appointment?.id,
      patientName,
      patientPhone,
      patientAge,
      patientGender,
      doctorName: appointment?.doctorName || doctorName,
      date: "27 Nov 2026",
      diagnosis,
      medicines: items,
      dietAdvice,
      followUpDate,
    };

    onSave(rx);
  }

  function triggerShare(platform: "WhatsApp" | "Email") {
    setToastMessage(`Prescription PDF successfully shared via ${platform} to ${patientPhone}`);
    setTimeout(() => setToastMessage(""), 3000);
  }

  return (
    <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
      <section
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Create prescription"
        style={{ maxWidth: "840px", width: "95%", maxHeight: "90vh", overflowY: "auto" }}
      >
        <div className="modal-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                background: "#EEF0FF",
                color: "var(--primary)",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: "16px",
              }}
            >
              Rx
            </div>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                Official Clinic Letterhead
              </span>
              <h2 style={{ margin: "2px 0 0", fontSize: "19px" }}>
                {showPreview ? "Prescription Letterhead Preview" : "Electronic Prescription Editor"}
              </h2>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ fontSize: "12px", height: "34px", padding: "0 10px" }}
              onClick={() => setShowPreview(!showPreview)}
            >
              {showPreview ? "Edit Mode" : "Preview Letterhead"}
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)" }}
            >
              <IconCross size={18} />
            </button>
          </div>
        </div>

        {/* Letterhead Header Bar */}
        <div
          style={{
            padding: "16px 24px",
            background: "linear-gradient(135deg, #1F2278 0%, #3E42B3 100%)",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <strong style={{ fontSize: "17px", display: "block" }}>{clinicName}</strong>
            <span style={{ fontSize: "12px", color: "#FFB085" }}>
              {appointment?.doctorName || doctorName} · Reg No: MCI-2012-78465
            </span>
          </div>
          <div style={{ textAlign: "right", fontSize: "12px", opacity: 0.9 }}>
            <div>Date: <strong>27 Nov 2026</strong></div>
            <div>Rx ID: <strong>RX-1002</strong></div>
          </div>
        </div>

        {/* Patient Details Sub-header */}
        <div
          style={{
            padding: "12px 24px",
            background: "#F8F9FF",
            borderBottom: "1px solid #E2E5F8",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "10px",
            fontSize: "12.5px",
          }}
        >
          <div>
            <span style={{ color: "var(--muted)" }}>Patient: </span>
            <strong>{patientName}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)" }}>Age/Gender: </span>
            <strong>{patientAge} Yrs / {patientGender}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)" }}>Phone: </span>
            <strong>{patientPhone}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)" }}>Vitals: </span>
            <strong style={{ color: "var(--primary)" }}>BP 120/80 · SpO2 99%</strong>
          </div>
        </div>

        {/* Body Content */}
        <div style={{ padding: "20px 24px" }}>
          {showPreview ? (
            /* Letterhead Print Preview */
            <div style={{ border: "1px solid #D8DCFA", borderRadius: "12px", padding: "20px", background: "#fff" }}>
              <div style={{ marginBottom: "16px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase" }}>
                  Clinical Diagnosis
                </span>
                <p style={{ fontSize: "15px", fontWeight: 700, color: "var(--primary-dark)", margin: "4px 0 0" }}>
                  {diagnosis}
                </p>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>
                  ℞ Prescribed Medications
                </span>
                <table className="dashboard-table" style={{ width: "100%", fontSize: "13px" }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left" }}>Medicine & Potency</th>
                      <th>Dosage (M-A-N)</th>
                      <th>Timing</th>
                      <th>Duration</th>
                      <th>Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.name}</strong> <span style={{ color: "var(--muted)" }}>({m.potency})</span>
                          {m.instructions && <div style={{ fontSize: "11px", color: "var(--muted)" }}>{m.instructions}</div>}
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 700, color: "var(--primary)" }}>{m.dosageSchedule}</td>
                        <td style={{ textAlign: "center" }}>{m.timing}</td>
                        <td style={{ textAlign: "center" }}>{m.duration}</td>
                        <td style={{ textAlign: "center" }}>{m.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "16px", padding: "14px", background: "#FAFBFF", borderRadius: "10px" }}>
                <div>
                  <strong style={{ fontSize: "12.5px", color: "var(--primary-dark)" }}>General & Dietary Advice:</strong>
                  <p style={{ fontSize: "12.5px", color: "var(--ink)", margin: "4px 0 0" }}>{dietAdvice}</p>
                </div>
                <div>
                  <strong style={{ fontSize: "12.5px", color: "var(--primary-dark)" }}>Next Follow-up Date:</strong>
                  <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--cta)", margin: "4px 0 0" }}>
                    {followUpDate} (After 7 days)
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Edit Mode */
            <>
              {/* Diagnosis Field */}
              <div className="field" style={{ marginBottom: "18px" }}>
                <label>Diagnosis & Clinical Findings *</label>
                <input
                  className="input"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Acute tension headache, Gastroesophageal reflux"
                  required
                />
              </div>

              {/* Medicines Table */}
              <div style={{ marginBottom: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                  <label style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>
                    Prescribed Medicines ({items.length})
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: "12px", height: "32px", padding: "0 10px", color: "var(--primary)" }}
                    onClick={addMedicineRow}
                  >
                    <IconPlus size={14} />
                    <span>+ Add Medicine</span>
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {items.map((item, index) => (
                    <div
                      key={item.id}
                      style={{
                        padding: "12px",
                        borderRadius: "10px",
                        background: "#FAFBFF",
                        border: "1px solid #E2E5F8",
                        display: "grid",
                        gridTemplateColumns: "1.8fr 1fr 1fr 1fr 1.2fr 36px",
                        gap: "8px",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <select
                          className="select"
                          style={{ height: "38px", fontSize: "12.5px" }}
                          value={item.name}
                          onChange={(e) => updateMedicine(index, "name", e.target.value)}
                        >
                          {initialMedicines.map((m) => (
                            <option key={m.name} value={m.name}>
                              {m.name} ({m.potency})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <select
                          className="select"
                          style={{ height: "38px", fontSize: "12px" }}
                          value={item.dosageSchedule}
                          onChange={(e) => updateMedicine(index, "dosageSchedule", e.target.value)}
                        >
                          <option value="1-0-1">1-0-1 (Morning & Night)</option>
                          <option value="1-1-1">1-1-1 (Thrice daily)</option>
                          <option value="1-0-0">1-0-0 (Morning only)</option>
                          <option value="0-0-1">0-0-1 (Night only)</option>
                          <option value="0-1-0">0-1-0 (Afternoon only)</option>
                          <option value="SOS">SOS (When required)</option>
                        </select>
                      </div>

                      <div>
                        <select
                          className="select"
                          style={{ height: "38px", fontSize: "12px" }}
                          value={item.timing}
                          onChange={(e) => updateMedicine(index, "timing", e.target.value as any)}
                        >
                          <option value="After food">After food</option>
                          <option value="Before food">Before food</option>
                          <option value="With food">With food</option>
                          <option value="Any time">Any time</option>
                        </select>
                      </div>

                      <div>
                        <select
                          className="select"
                          style={{ height: "38px", fontSize: "12px" }}
                          value={item.duration}
                          onChange={(e) => updateMedicine(index, "duration", e.target.value)}
                        >
                          <option value="3 days">3 days</option>
                          <option value="5 days">5 days</option>
                          <option value="7 days">7 days</option>
                          <option value="10 days">10 days</option>
                          <option value="14 days">14 days</option>
                          <option value="1 month">1 month</option>
                        </select>
                      </div>

                      <div>
                        <input
                          className="input"
                          style={{ height: "38px", fontSize: "12px" }}
                          placeholder="Special instructions"
                          value={item.instructions || ""}
                          onChange={(e) => updateMedicine(index, "instructions", e.target.value)}
                        />
                      </div>

                      <button
                        type="button"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#E11D48",
                          cursor: "pointer",
                          display: "grid",
                          placeItems: "center",
                        }}
                        onClick={() => removeMedicine(index)}
                        title="Remove medicine"
                      >
                        <IconTrash size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Diet Advice & Follow-up */}
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "14px", marginBottom: "18px" }}>
                <div className="field">
                  <label>Dietary & Lifestyle Advice</label>
                  <textarea
                    className="input"
                    rows={2}
                    style={{ height: "auto", padding: "8px 10px", fontSize: "12.5px" }}
                    value={dietAdvice}
                    onChange={(e) => setDietAdvice(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Next Follow-up Consultation</label>
                  <input
                    className="input"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: "6px", marginTop: "6px" }}>
                    {[
                      { label: "+7 days", days: 7 },
                      { label: "+14 days", days: 14 },
                      { label: "+30 days", days: 30 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}
                        onClick={() => {
                          const d = new Date();
                          d.setDate(d.getDate() + preset.days);
                          setFollowUpDate(d.toISOString().slice(0, 10));
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {toastMessage && (
            <div
              style={{
                padding: "10px 14px",
                borderRadius: "8px",
                background: "#ECFDF5",
                color: "#065F46",
                border: "1px solid #A7F3D0",
                fontSize: "13px",
                marginBottom: "14px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <IconCheck size={16} />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* Modal Actions */}
          <div
            className="modal-actions"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid #E2E5F8",
              paddingTop: "16px",
              marginTop: "16px",
            }}
          >
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "12.5px" }}
                onClick={() => triggerShare("WhatsApp")}
              >
                <span>💬 Send WhatsApp</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "12.5px" }}
                onClick={() => triggerShare("Email")}
              >
                <span>✉ Email Rx PDF</span>
              </button>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                onClick={handleSave}
              >
                Save & Issue Prescription
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
