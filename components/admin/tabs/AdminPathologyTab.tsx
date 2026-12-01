"use client";

import React, { useState, useMemo } from "react";
import { PathologySample } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import UpgradeBanner from "../UpgradeBanner";
import {
  IconMicroscope,
  IconPlus,
  IconClock,
  IconCheck,
  IconCross,
  IconFileText,
  IconDownload,
} from "../AdminIcons";

function isSampleOverdue(sample: PathologySample) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return (
    sample.isOverdue ||
    sample.turnaroundStatus === "Overdue" ||
    (sample.turnaroundStatus !== "Report Ready" && Boolean(sample.expectedDate) && sample.expectedDate < today)
  );
}

interface AdminPathologyTabProps {
  samples: PathologySample[];
  doctors: { name: string; slug: string }[];
  onAddSample: (sample: PathologySample) => Promise<boolean>;
  onUpdateSample: (updated: PathologySample) => Promise<boolean>;
}

export default function AdminPathologyTab({
  samples,
  doctors,
  onAddSample,
  onUpdateSample,
}: AdminPathologyTabProps) {
  const { canAccess, clinicName } = useEntitlements();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showAddModal, setShowAddModal] = useState(false);
  const [resultTarget, setResultTarget] = useState<PathologySample | null>(null);
  const [reportTarget, setReportTarget] = useState<PathologySample | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const [toastIsError, setToastIsError] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState("Not recorded");
  const [testName, setTestName] = useState("");
  const [sampleType, setSampleType] = useState<"" | PathologySample["sampleType"]>("");
  const [orderedBy, setOrderedBy] = useState("");
  const [collectionDate, setCollectionDate] = useState("");
  const [expectedDate, setExpectedDate] = useState("");

  const [resultSummary, setResultSummary] = useState("");
  const [normalRange, setNormalRange] = useState("");

  function showToast(msg: string, isError = false) {
    setToastMessage(msg);
    setToastIsError(isError);
    setTimeout(() => setToastMessage(""), 2800);
  }

  const stats = useMemo(() => {
    return {
      total: samples.length,
      ordered: samples.filter((s) => s.turnaroundStatus === "Ordered").length,
      collected: samples.filter((s) => s.turnaroundStatus === "Collected").length,
      inLab: samples.filter((s) => s.turnaroundStatus === "In Lab").length,
      reportReady: samples.filter((s) => s.turnaroundStatus === "Report Ready").length,
      overdue: samples.filter(isSampleOverdue).length,
    };
  }, [samples]);

  const filtered = useMemo(() => {
    return samples.filter((s) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !s.patientName.toLowerCase().includes(q) &&
          !s.testName.toLowerCase().includes(q) &&
          !s.id.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (statusFilter === "overdue") {
        if (!isSampleOverdue(s)) return false;
      } else if (statusFilter !== "all" && s.turnaroundStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [samples, search, statusFilter]);

  async function handleCreateSample(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim() || !testName || !sampleType) return;

    const newSample: PathologySample = {
      id: "",
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientAge: parseInt(patientAge, 10) || 0,
      patientGender,
      testName,
      sampleType,
      orderedByDoctor: orderedBy,
      collectionDate,
      expectedDate,
      turnaroundStatus: collectionDate ? "Collected" : "Ordered",
      isOverdue: false,
    };

    const saved = await onAddSample(newSample);
    if (!saved) {
      showToast("Could not save lab requisition. Check the API error and try again.", true);
      return;
    }
    setShowAddModal(false);
    showToast(`Lab requisition created for ${newSample.patientName}`);
    setPatientName("");
    setPatientPhone("");
    setPatientAge("");
    setPatientGender("Not recorded");
    setTestName("");
    setSampleType("");
    setOrderedBy("");
    setCollectionDate("");
    setExpectedDate("");
  }

  async function handleSaveResult(e: React.FormEvent) {
    e.preventDefault();
    if (!resultTarget) return;

    const updated: PathologySample = {
      ...resultTarget,
      resultSummary,
      normalRange,
      turnaroundStatus: "Report Ready",
      isOverdue: false,
      reportDate: new Date().toISOString(),
    };

    const saved = await onUpdateSample(updated);
    if (!saved) {
      showToast("Could not save test results. Check the API error and try again.", true);
      return;
    }
    setResultTarget(null);
    showToast(`Test results recorded for ${updated.patientName}`);
  }

  async function handleMarkCollected(sample: PathologySample) {
    const updated = {
      ...sample,
      collectionDate: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
      turnaroundStatus: "Collected" as const,
    };
    if (await onUpdateSample(updated)) {
      showToast(`Sample marked collected for ${sample.patientName}`);
    } else {
      showToast("Could not update sample status. Check the API error and try again.", true);
    }
  }

  const isFullPlan = canAccess("pathology");

  return (
    <div className="tab-pane-fade">
      {/* Header Row */}
      <div className="directory-header-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <h3 className="section-title">Pathology &amp; Biopsy Lab Workflow</h3>
          <p className="section-subtitle">
            Track specimen collection, lab turnaround SLAs, overdue alerts, and diagnostic reports.
          </p>
        </div>

        <button type="button" className="btn-quick-leave" onClick={() => setShowAddModal(true)}>
          <IconPlus size={15} />
          <span>Order Lab Test</span>
        </button>
      </div>

      {!isFullPlan && (
        <UpgradeBanner
          featureName="Pathology & Biopsy Workflow"
          requiredPlan="Full"
          description="Sample collection tracking, biopsy turnaround flags, overdue turnaround alerts, and automated lab report generation are included in the Full Plan."
        />
      )}

      {/* 5 Turnaround KPI Cards */}
      <div className="admin-kpi-grid" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
        <div className="kpi-card">
          <div className="kpi-icon-box"><IconMicroscope size={20} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Total Tests</span>
            <strong className="kpi-value">{stats.total}</strong>
            <span className="kpi-meta">All orders</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box"><IconClock size={20} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Collected</span>
            <strong className="kpi-value">{stats.collected}</strong>
            <span className="kpi-meta">Awaiting lab run</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "#FFFBEB", color: "#D97706" }}><IconClock size={20} /></div>
          <div className="kpi-info">
            <span className="kpi-label">In Lab Station</span>
            <strong className="kpi-value">{stats.inLab}</strong>
            <span className="kpi-meta">Processing</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "#ECFDF5", color: "#059669" }}><IconCheck size={20} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Report Ready</span>
            <strong className="kpi-value" style={{ color: "#059669" }}>{stats.reportReady}</strong>
            <span className="kpi-meta">Verified by MD</span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderColor: stats.overdue > 0 ? "#FECDD3" : undefined }}>
          <div className="kpi-icon-box" style={{ background: "#FFF1F2", color: "#E11D48" }}><IconClock size={20} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Overdue Alerts</span>
            <strong className="kpi-value" style={{ color: "#E11D48" }}>{stats.overdue}</strong>
            <span className="kpi-meta">Action required</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="table-controls-bar">
        <div className="search-box-wrap">
          <input
            className="admin-search-input"
            placeholder="Search test name, sample ID, or patient..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="admin-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Turnaround Statuses</option>
          <option value="Ordered">Ordered</option>
          <option value="Collected">Collected</option>
          <option value="In Lab">In Lab</option>
          <option value="Report Ready">Report Ready</option>
          <option value="overdue">Overdue Alerts ({stats.overdue})</option>
        </select>
      </div>

      {toastMessage && (
        <div
          style={{
            padding: "10px 16px",
            background: toastIsError ? "#FFF1F2" : "#ECFDF5",
            color: toastIsError ? "#9F1239" : "#065F46",
            borderRadius: "10px",
            border: toastIsError ? "1px solid #FECDD3" : "1px solid #A7F3D0",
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

      {/* Pathology Table Card */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <h4 className="widget-title" style={{ margin: 0, fontSize: 16 }}>
            Lab &amp; Biopsy Requisitions ({filtered.length})
          </h4>
          <span className="results-total-sub">Real-time specimen tracking</span>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Sample ID</th>
                <th>Patient</th>
                <th>Test / Investigation</th>
                <th>Sample Type</th>
                <th>Ordered By</th>
                <th>Collection Date</th>
                <th>Status</th>
                <th className="th-actions">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td><strong style={{ color: "var(--primary)" }}>{s.id}</strong></td>
                  <td>
                    <div className="cell-patient">
                      <strong>{s.patientName}</strong>
                      <span className="patient-meta">
                        {s.patientAge ? `${s.patientAge} yrs` : "Age not recorded"} / {s.patientGender}
                        {s.patientPhone ? ` | ${s.patientPhone}` : ""}
                      </span>
                    </div>
                  </td>
                  <td>
                    <strong style={{ color: "var(--primary-dark)" }}>{s.testName}</strong>
                    {s.resultSummary && <div className="cell-patient-note">{s.resultSummary}</div>}
                  </td>
                  <td>
                    <span className="reason-pill" style={s.sampleType === "Tissue Biopsy" ? { background: "#FFF1F2", color: "#E11D48" } : undefined}>
                      {s.sampleType}
                    </span>
                  </td>
                  <td>{s.orderedByDoctor}</td>
                  <td>{s.collectionDate || "Not collected"}</td>
                  <td>
                    <span
                      className={`payment-pill ${
                        s.turnaroundStatus === "Report Ready"
                          ? "pill-paid"
                          : isSampleOverdue(s)
                          ? "pill-refunded"
                          : "pill-pending"
                      }`}
                    >
                      {isSampleOverdue(s) ? "Overdue" : s.turnaroundStatus}
                    </span>
                  </td>
                  <td>
                    {s.turnaroundStatus === "Report Ready" ? (
                      <button
                        type="button"
                        className="action-pill action-pill-notes"
                        onClick={() => setReportTarget(s)}
                      >
                        <IconFileText size={13} />
                        <span>Report</span>
                      </button>
                    ) : s.turnaroundStatus === "Ordered" ? (
                      <button
                        type="button"
                        className="action-pill action-pill-reschedule"
                        onClick={() => void handleMarkCollected(s)}
                      >
                        <span>Mark Collected</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="action-pill action-pill-reschedule"
                        onClick={() => {
                          setResultSummary(s.resultSummary || "");
                          setNormalRange(s.normalRange || "");
                          setResultTarget(s);
                        }}
                      >
                        <span>Enter Results</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Sample Modal */}
      {showAddModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "560px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Diagnostic Requisition
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>Order Pathology / Biopsy Test</h2>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSample} style={{ padding: "20px 24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Patient Full Name *</label>
                  <input className="input" placeholder="Enter full name" value={patientName} onChange={(e) => setPatientName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Mobile Number</label>
                  <input className="input" type="tel" placeholder="Enter phone number" value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Age</label>
                  <input className="input" type="number" min="0" placeholder="Not recorded" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} />
                </div>
                <div className="field">
                  <label>Gender</label>
                  <select className="select" value={patientGender} onChange={(e) => setPatientGender(e.target.value)}>
                    <option value="Not recorded">Not recorded</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Investigation / Test Requested *</label>
                  <select className="select" value={testName} onChange={(e) => setTestName(e.target.value)} required>
                    <option value="">Select a test</option>
                    <option value="Complete Blood Count (CBC) with ESR">Complete Blood Count (CBC)</option>
                    <option value="Tissue Biopsy (Histopathology)">Tissue Biopsy (Histopathology)</option>
                    <option value="Liver Function Test (LFT)">Liver Function Test (LFT)</option>
                    <option value="Lipid Profile">Lipid Profile</option>
                    <option value="HbA1c & Fasting Insulin">HbA1c &amp; Fasting Insulin</option>
                    <option value="Thyroid Profile (T3, T4, TSH)">Thyroid Profile (T3, T4, TSH)</option>
                    <option value="Urine Routine & Microscopy">Urine Routine &amp; Microscopy</option>
                  </select>
                </div>
                <div className="field">
                  <label>Sample Specimen Type *</label>
                  <select className="select" value={sampleType} onChange={(e) => setSampleType(e.target.value as "" | PathologySample["sampleType"])} required>
                    <option value="">Select sample type</option>
                    <option value="Blood">Blood (EDTA / Serum)</option>
                    <option value="Tissue Biopsy">Tissue Biopsy in Formalin</option>
                    <option value="Urine">Urine</option>
                    <option value="Fluid">Body Fluid / Aspirate</option>
                  </select>
                </div>
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Referring Doctor</label>
                <select className="select" value={orderedBy} onChange={(e) => setOrderedBy(e.target.value)}>
                  <option value="">Select a doctor</option>
                  {doctors.map((doc) => (
                    <option key={doc.slug} value={doc.name}>
                      {doc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
                <div className="field">
                  <label>Collection Date (if collected)</label>
                  <input className="input" type="date" value={collectionDate} onChange={(e) => setCollectionDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>Expected Date (optional)</label>
                  <input className="input" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
                </div>
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--secondary)", color: "#fff", border: "none" }}>
                  Create Lab Requisition
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Enter Result Modal */}
      {resultTarget && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "520px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Lab Reporting Station
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>{resultTarget.testName}</h2>
              </div>
              <button type="button" onClick={() => setResultTarget(null)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveResult} style={{ padding: "20px 24px" }}>
              <div className="clinic-status-box" style={{ marginBottom: 14 }}>
                <div>Patient: <strong>{resultTarget.patientName}</strong> ({resultTarget.patientAge} Yrs / {resultTarget.patientGender})</div>
                <div>Sample ID: <strong>{resultTarget.id}</strong> &bull; Specimen: {resultTarget.sampleType}</div>
              </div>

              <div className="field" style={{ marginBottom: "14px" }}>
                <label>Findings &amp; Clinical Result Summary *</label>
                <textarea className="input" rows={3} style={{ height: "auto" }} placeholder="Enter numerical values and pathologist interpretation..." value={resultSummary} onChange={(e) => setResultSummary(e.target.value)} required />
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Biological Reference Interval / Normal Range</label>
                <input className="input" placeholder="e.g. Normal < 5.7%, Hb: 13-17 g/dL" value={normalRange} onChange={(e) => setNormalRange(e.target.value)} />
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setResultTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--primary)", color: "#fff", border: "none" }}>
                  Approve &amp; Issue Lab Report
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* View / Print Report Modal */}
      {reportTarget && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "600px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Diagnostic Report
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>{reportTarget.id}</h2>
              </div>
              <button type="button" onClick={() => setReportTarget(null)}>
                <IconCross size={18} />
              </button>
            </div>

            <div style={{ padding: "20px 24px" }}>
              <div style={{ textAlign: "center", borderBottom: "1px dashed #E2E5F8", paddingBottom: "14px", marginBottom: "16px" }}>
                <strong style={{ fontSize: "17px", color: "var(--primary-dark)" }}>{clinicName} Diagnostics</strong>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>NABL Accredited Pathology &amp; Biopsy Laboratory</div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "12.5px", marginBottom: "16px" }}>
                <div>Patient: <strong>{reportTarget.patientName}</strong></div>
                <div>Age/Sex: <strong>{reportTarget.patientAge} Y / {reportTarget.patientGender}</strong></div>
                <div>Ordered By: <strong>{reportTarget.orderedByDoctor}</strong></div>
                <div>Date: <strong>{reportTarget.collectionDate}</strong></div>
              </div>

              <div className="clinic-status-box" style={{ marginBottom: 18 }}>
                <h4 style={{ margin: "0 0 8px", fontSize: "14.5px", color: "var(--primary-dark)" }}>{reportTarget.testName}</h4>
                <div style={{ fontSize: "13.5px", color: "var(--ink)", lineHeight: 1.6, marginBottom: "10px" }}>{reportTarget.resultSummary}</div>
                {reportTarget.normalRange && (
                  <div style={{ fontSize: "12px", color: "var(--muted)", borderTop: "1px dashed #D8DCFA", paddingTop: "8px" }}>
                    <strong>Reference Intervals: </strong>{reportTarget.normalRange}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "var(--muted)", borderTop: "1px solid #E2E5F8", paddingTop: "12px" }}>
                <span>Verified by: <strong>{reportTarget.labTechnician || "Not recorded"}</strong></span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => alert("Report downloaded / sent to patient")}>
                  <IconDownload size={14} />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
