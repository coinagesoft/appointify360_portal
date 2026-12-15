"use client";

import "../pathology-tab.css";
import React, { useEffect, useMemo, useState } from "react";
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

/* ---------- helpers ---------- */

function todayInClinic() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function isSampleOverdue(sample: PathologySample) {
  const today = todayInClinic();
  return (
    sample.isOverdue ||
    sample.turnaroundStatus === "Overdue" ||
    (sample.turnaroundStatus !== "Report Ready" && Boolean(sample.expectedDate) && sample.expectedDate < today)
  );
}

function formatDate(value?: string) {
  if (!value) return "";
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(parsed);
}

function badgeClass(sample: PathologySample) {
  if (sample.turnaroundStatus === "Report Ready") return "ready";
  if (isSampleOverdue(sample)) return "overdue";
  if (sample.turnaroundStatus === "Collected") return "collected";
  if (sample.turnaroundStatus === "In Lab") return "lab";
  return "";
}

/* ---------- component ---------- */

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
  const [saving, setSaving] = useState(false);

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
  }

  // Toast disappears by itself
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Esc closes whichever dialog is open
  useEffect(() => {
    if (!showAddModal && !resultTarget && !reportTarget) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setShowAddModal(false);
      setResultTarget(null);
      setReportTarget(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showAddModal, resultTarget, reportTarget]);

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

  const filterChips: { value: string; label: string; count: number }[] = [
    { value: "all", label: "All", count: stats.total },
    { value: "Ordered", label: "Ordered", count: stats.ordered },
    { value: "Collected", label: "Collected", count: stats.collected },
    { value: "In Lab", label: "In Lab", count: stats.inLab },
    { value: "Report Ready", label: "Report Ready", count: stats.reportReady },
    { value: "overdue", label: "Overdue", count: stats.overdue },
  ];

  async function handleCreateSample(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim() || !testName || !sampleType || saving) return;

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

    setSaving(true);
    try {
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
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveResult(e: React.FormEvent) {
    e.preventDefault();
    if (!resultTarget || saving) return;

    const updated: PathologySample = {
      ...resultTarget,
      resultSummary,
      normalRange,
      turnaroundStatus: "Report Ready",
      isOverdue: false,
      reportDate: new Date().toISOString(),
    };

    setSaving(true);
    try {
      const saved = await onUpdateSample(updated);
      if (!saved) {
        showToast("Could not save test results. Check the API error and try again.", true);
        return;
      }
      setResultTarget(null);
      showToast(`Test results recorded for ${updated.patientName}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkCollected(sample: PathologySample) {
    const updated = {
      ...sample,
      collectionDate: todayInClinic(),
      turnaroundStatus: "Collected" as const,
    };
    if (await onUpdateSample(updated)) {
      showToast(`Sample marked collected for ${sample.patientName}`);
    } else {
      showToast("Could not update sample status. Check the API error and try again.", true);
    }
  }

  function printReport() {
    window.setTimeout(() => window.print(), 100);
  }

  const isFullPlan = canAccess("pathology");

  return (
    <div className="tab-pane-fade pt">
      {/* ===== Header ===== */}
      <div className="pt-head">
        <div>
          <h3 className="pt-title">Pathology &amp; Biopsy Lab Workflow</h3>
          <p className="pt-sub">
            Track specimen collection, lab turnaround, overdue alerts, and diagnostic reports.
          </p>
        </div>
        <button type="button" className="pt-btn pt-btn-primary" onClick={() => setShowAddModal(true)}>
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

      {/* ===== KPI cards ===== */}
      <div className="pt-kpis">
        <div className="pt-kpi">
          <div className="pt-kpi-icon"><IconMicroscope size={20} /></div>
          <div>
            <span className="pt-kpi-label">Total Tests</span>
            <strong className="pt-kpi-value">{stats.total}</strong>
            <span className="pt-kpi-meta">All orders</span>
          </div>
        </div>

        <div className="pt-kpi">
          <div className="pt-kpi-icon slate"><IconClock size={20} /></div>
          <div>
            <span className="pt-kpi-label">Ordered</span>
            <strong className="pt-kpi-value">{stats.ordered}</strong>
            <span className="pt-kpi-meta">Awaiting collection</span>
          </div>
        </div>

        <div className="pt-kpi">
          <div className="pt-kpi-icon"><IconClock size={20} /></div>
          <div>
            <span className="pt-kpi-label">Collected</span>
            <strong className="pt-kpi-value">{stats.collected}</strong>
            <span className="pt-kpi-meta">Awaiting lab run</span>
          </div>
        </div>

        <div className="pt-kpi">
          <div className="pt-kpi-icon amber"><IconClock size={20} /></div>
          <div>
            <span className="pt-kpi-label">In Lab</span>
            <strong className="pt-kpi-value">{stats.inLab}</strong>
            <span className="pt-kpi-meta">Processing</span>
          </div>
        </div>

        <div className="pt-kpi">
          <div className="pt-kpi-icon green"><IconCheck size={20} /></div>
          <div>
            <span className="pt-kpi-label">Report Ready</span>
            <strong className="pt-kpi-value">{stats.reportReady}</strong>
            <span className="pt-kpi-meta">Report issued</span>
          </div>
        </div>

        <div className={`pt-kpi${stats.overdue > 0 ? " alert" : ""}`}>
          <div className="pt-kpi-icon red"><IconClock size={20} /></div>
          <div>
            <span className="pt-kpi-label">Overdue</span>
            <strong className="pt-kpi-value">{stats.overdue}</strong>
            <span className="pt-kpi-meta">Action required</span>
          </div>
        </div>
      </div>

      {/* ===== Filters ===== */}
      <div className="pt-toolbar">
        <input
          className="pt-input pt-search"
          placeholder="Search patient, test or sample ID…"
          aria-label="Search lab requisitions"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="pt-chips" role="group" aria-label="Filter by status">
          {filterChips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              className={`pt-chip${statusFilter === chip.value ? " on" : ""}`}
              aria-pressed={statusFilter === chip.value}
              onClick={() => setStatusFilter(chip.value)}
            >
              {chip.label}
              <span>{chip.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ===== Table ===== */}
      <div className="pt-card">
        <div className="pt-card-head">
          <h4>Lab &amp; Biopsy Requisitions ({filtered.length})</h4>
          <span>Real-time specimen tracking</span>
        </div>

        <div className="pt-table-wrap">
          <table className="pt-table">
            <thead>
              <tr>
                <th>Sample ID</th>
                <th>Patient</th>
                <th>Test / Investigation</th>
                <th>Sample Type</th>
                <th>Ordered By</th>
                <th>Collected On</th>
                <th>Status</th>
                <th className="pt-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="pt-empty">
                      {samples.length === 0
                        ? "No lab requisitions yet. Click “Order Lab Test” to create the first one."
                        : "No requisitions match your search or filter."}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id}>
                    <td><span className="pt-id">{s.id}</span></td>
                    <td>
                      <div className="pt-patient">
                        <strong>{s.patientName}</strong>
                        <span className="pt-meta">
                          {s.patientAge ? `${s.patientAge} yrs` : "Age not recorded"} · {s.patientGender}
                          {s.patientPhone ? ` · ${s.patientPhone}` : ""}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="pt-test">
                        <strong>{s.testName}</strong>
                        {s.resultSummary && <div className="pt-note">{s.resultSummary}</div>}
                      </div>
                    </td>
                    <td>
                      <span className={`pt-pill${s.sampleType === "Tissue Biopsy" ? " biopsy" : ""}`}>
                        {s.sampleType}
                      </span>
                    </td>
                    <td>{s.orderedByDoctor || <span className="pt-dim">—</span>}</td>
                    <td className="pt-nowrap">
                      {s.collectionDate ? formatDate(s.collectionDate) : <span className="pt-dim">Not collected</span>}
                    </td>
                    <td>
                      <span className={`pt-badge ${badgeClass(s)}`}>
                        {isSampleOverdue(s) && s.turnaroundStatus !== "Report Ready" ? "Overdue" : s.turnaroundStatus}
                      </span>
                    </td>
                    <td className="pt-right">
                      {s.turnaroundStatus === "Report Ready" ? (
                        <button type="button" className="pt-action" onClick={() => setReportTarget(s)}>
                          <IconFileText size={13} />
                          <span>View report</span>
                        </button>
                      ) : s.turnaroundStatus === "Ordered" ? (
                        <button type="button" className="pt-action" onClick={() => void handleMarkCollected(s)}>
                          <span>Mark collected</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="pt-action solid"
                          onClick={() => {
                            setResultSummary(s.resultSummary || "");
                            setNormalRange(s.normalRange || "");
                            setResultTarget(s);
                          }}
                        >
                          <span>Enter results</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {toastMessage && (
        <div role="status" className={`pt-toast${toastIsError ? " error" : ""}`}>
          <IconCheck size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ===== Add sample modal ===== */}
      {showAddModal && (
        <div className="pt-backdrop" role="presentation">
          <section className="pt-modal" style={{ maxWidth: 600 }} role="dialog" aria-modal="true" aria-label="Order pathology or biopsy test">
            <div className="pt-modal-head">
              <div>
                <span className="pt-eyebrow">Diagnostic Requisition</span>
                <h2>Order Pathology / Biopsy Test</h2>
              </div>
              <button type="button" className="pt-close" onClick={() => setShowAddModal(false)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSample} style={{ display: "contents" }}>
              <div className="pt-modal-body">
                <div className="pt-grid2 wide">
                  <div className="pt-field">
                    <label htmlFor="pt-name">Patient full name *</label>
                    <input id="pt-name" className="pt-input" placeholder="Enter full name" value={patientName} onChange={(e) => setPatientName(e.target.value)} required autoFocus />
                  </div>
                  <div className="pt-field">
                    <label htmlFor="pt-phone">Mobile number</label>
                    <input id="pt-phone" className="pt-input" type="tel" placeholder="Enter phone number" value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} />
                  </div>
                </div>

                <div className="pt-grid2">
                  <div className="pt-field">
                    <label htmlFor="pt-age">Age</label>
                    <input id="pt-age" className="pt-input" type="number" min="0" placeholder="Not recorded" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} />
                  </div>
                  <div className="pt-field">
                    <label htmlFor="pt-gender">Gender</label>
                    <select id="pt-gender" className="pt-input" value={patientGender} onChange={(e) => setPatientGender(e.target.value)}>
                      <option value="Not recorded">Not recorded</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="pt-grid2">
                  <div className="pt-field">
                    <label htmlFor="pt-test">Investigation / test requested *</label>
                    <select id="pt-test" className="pt-input" value={testName} onChange={(e) => setTestName(e.target.value)} required>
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
                  <div className="pt-field">
                    <label htmlFor="pt-sample">Sample specimen type *</label>
                    <select id="pt-sample" className="pt-input" value={sampleType} onChange={(e) => setSampleType(e.target.value as "" | PathologySample["sampleType"])} required>
                      <option value="">Select sample type</option>
                      <option value="Blood">Blood (EDTA / Serum)</option>
                      <option value="Tissue Biopsy">Tissue Biopsy in Formalin</option>
                      <option value="Urine">Urine</option>
                      <option value="Fluid">Body Fluid / Aspirate</option>
                    </select>
                  </div>
                </div>

                <div className="pt-field pt-full">
                  <label htmlFor="pt-doctor">Referring doctor</label>
                  <select id="pt-doctor" className="pt-input" value={orderedBy} onChange={(e) => setOrderedBy(e.target.value)}>
                    <option value="">Select a doctor</option>
                    {doctors.map((doc) => (
                      <option key={doc.slug} value={doc.name}>{doc.name}</option>
                    ))}
                  </select>
                </div>

                <div className="pt-grid2" style={{ marginBottom: 0 }}>
                  <div className="pt-field">
                    <label htmlFor="pt-collected">Collection date (if collected)</label>
                    <input id="pt-collected" className="pt-input" type="date" value={collectionDate} onChange={(e) => setCollectionDate(e.target.value)} />
                  </div>
                  <div className="pt-field">
                    <label htmlFor="pt-expected">Expected date (optional)</label>
                    <input id="pt-expected" className="pt-input" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="pt-modal-foot">
                <button type="button" className="pt-btn pt-btn-ghost" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="pt-btn pt-btn-primary" disabled={saving}>
                  {saving ? "Saving…" : "Create lab requisition"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ===== Enter result modal ===== */}
      {resultTarget && (
        <div className="pt-backdrop" role="presentation">
          <section className="pt-modal" style={{ maxWidth: 540 }} role="dialog" aria-modal="true" aria-label="Enter test results">
            <div className="pt-modal-head">
              <div>
                <span className="pt-eyebrow">Lab Reporting Station</span>
                <h2>{resultTarget.testName}</h2>
              </div>
              <button type="button" className="pt-close" onClick={() => setResultTarget(null)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveResult} style={{ display: "contents" }}>
              <div className="pt-modal-body">
                <div className="pt-info">
                  <div>Patient: <strong>{resultTarget.patientName}</strong> ({resultTarget.patientAge || "—"} yrs / {resultTarget.patientGender})</div>
                  <div>Sample ID: <strong>{resultTarget.id}</strong> · Specimen: {resultTarget.sampleType}</div>
                </div>

                <div className="pt-field pt-full">
                  <label htmlFor="pt-result">Findings &amp; clinical result summary *</label>
                  <textarea id="pt-result" className="pt-input" rows={4} placeholder="Enter numerical values and pathologist interpretation…" value={resultSummary} onChange={(e) => setResultSummary(e.target.value)} required autoFocus />
                </div>

                <div className="pt-field">
                  <label htmlFor="pt-range">Reference interval / normal range</label>
                  <input id="pt-range" className="pt-input" placeholder="e.g. Normal < 5.7%, Hb: 13-17 g/dL" value={normalRange} onChange={(e) => setNormalRange(e.target.value)} />
                </div>
              </div>

              <div className="pt-modal-foot">
                <button type="button" className="pt-btn pt-btn-ghost" onClick={() => setResultTarget(null)}>Cancel</button>
                <button type="submit" className="pt-btn pt-btn-primary" disabled={saving}>
                  {saving ? "Saving…" : "Approve & issue lab report"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ===== View / print report modal ===== */}
      {reportTarget && (
        <div className="pt-backdrop" role="presentation">
          <section className="pt-modal" style={{ maxWidth: 640 }} role="dialog" aria-modal="true" aria-label="Diagnostic report">
            <div className="pt-modal-head pt-no-print">
              <div>
                <span className="pt-eyebrow">Diagnostic Report</span>
                <h2>{reportTarget.id}</h2>
              </div>
              <button type="button" className="pt-close" onClick={() => setReportTarget(null)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <div className="pt-modal-body pt-sheet">
              <div className="pt-sheet-head">
                <strong>{clinicName} Diagnostics</strong>
                <span>NABL Accredited Pathology &amp; Biopsy Laboratory</span>
              </div>

              <div className="pt-sheet-grid">
                <div>Patient: <strong>{reportTarget.patientName}</strong></div>
                <div>Age / Sex: <strong>{reportTarget.patientAge || "—"} Y / {reportTarget.patientGender}</strong></div>
                <div>Ordered by: <strong>{reportTarget.orderedByDoctor || "—"}</strong></div>
                <div>Collected on: <strong>{formatDate(reportTarget.collectionDate) || "—"}</strong></div>
              </div>

              <div className="pt-result">
                <h4>{reportTarget.testName}</h4>
                <p>{reportTarget.resultSummary}</p>
                {reportTarget.normalRange && (
                  <div className="pt-range">
                    <strong>Reference interval: </strong>{reportTarget.normalRange}
                  </div>
                )}
              </div>

              <div className="pt-sheet-foot">
                <span>Verified by: <strong>{reportTarget.labTechnician || "Not recorded"}</strong></span>
                <button type="button" className="pt-btn pt-btn-ghost pt-no-print" style={{ height: 34 }} onClick={printReport}>
                  <IconDownload size={14} />
                  <span>Print / Save as PDF</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}