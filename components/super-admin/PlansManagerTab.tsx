"use client";

import React, { useState } from "react";
import {
  DynamicPlan,
  EXISTING_FEATURES,
  ExistingFeatureKey,
  FEATURE_BY_KEY,
  DEFAULT_DYNAMIC_PLANS,
} from "@/lib/super-admin-store";
import {
  IconCheck,
  IconPlus,
  IconCross,
  IconTrash,
  IconRefresh,
  IconEdit,
} from "@/components/admin/AdminIcons";

interface PlansManagerTabProps {
  plans: DynamicPlan[];
  onSavePlans: (nextPlans: DynamicPlan[]) => void;
  coreFeatureKeys: ExistingFeatureKey[];
  onSaveCoreFeatureKeys: (nextKeys: ExistingFeatureKey[]) => Promise<void>;
}

export default function PlansManagerTab({ plans, onSavePlans, coreFeatureKeys, onSaveCoreFeatureKeys }: PlansManagerTabProps) {
  const [toast, setToast] = useState("");
  const [editingPlan, setEditingPlan] = useState<DynamicPlan | null>(null);
  const [showNewPlanModal, setShowNewPlanModal] = useState(false);
  const [matrixSearch, setMatrixSearch] = useState("");

  const [addFeatureSelections, setAddFeatureSelections] = useState<Record<string, ExistingFeatureKey | "">>({});

  // New plan form state
  const [newPlanName, setNewPlanName] = useState("");
  const [newPlanSummary, setNewPlanSummary] = useState("");
  const [newDoctorsLimit, setNewDoctorsLimit] = useState("Up to 10 Doctors");
  const [newReceptionistsLimit, setNewReceptionistsLimit] = useState("Up to 5 Receptionists");
  const [newPharmacistsLimit, setNewPharmacistsLimit] = useState("Up to 3 Pharmacists");
  const [newPlanFeatures, setNewPlanFeatures] = useState<ExistingFeatureKey[]>([
    "appointments_queue",
    "patients_directory",
    "payments_billing",
    "availability_leave",
    "prescriptions_rx",
  ]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  function handleAddFeatureToPlan(planId: string, featureKey: ExistingFeatureKey | "") {
    if (!featureKey) return;
    const next = plans.map((p) => {
      if (p.id !== planId) return p;
      if (p.features.includes(featureKey)) return p;
      return { ...p, features: [...p.features, featureKey] };
    });
    onSavePlans(next);
    setAddFeatureSelections((prev) => ({ ...prev, [planId]: "" }));
    notify(`Added "${FEATURE_BY_KEY[featureKey].shortLabel}" to plan`);
  }

  function handleRemoveFeatureFromPlan(planId: string, featureKey: ExistingFeatureKey) {
    const next = plans.map((p) => {
      if (p.id !== planId) return p;
      return { ...p, features: p.features.filter((f) => f !== featureKey) };
    });
    onSavePlans(next);
    notify(`Removed "${FEATURE_BY_KEY[featureKey].shortLabel}" from plan`);
  }

  function handleToggleFeatureInMatrix(planId: string, featureKey: ExistingFeatureKey) {
    const targetPlan = plans.find((p) => p.id === planId);
    if (!targetPlan) return;
    const exists = targetPlan.features.includes(featureKey);
    const next = plans.map((p) => {
      if (p.id !== planId) return p;
      return {
        ...p,
        features: exists
          ? p.features.filter((f) => f !== featureKey)
          : [...p.features, featureKey],
      };
    });
    onSavePlans(next);
    notify(
      `${exists ? "Removed" : "Added"} "${FEATURE_BY_KEY[featureKey].shortLabel}" ${exists ? "from" : "to"} ${targetPlan.name}`
    );
  }

  function handleMoveFeature(fromPlanId: string, toPlanId: string, featureKey: ExistingFeatureKey) {
    if (fromPlanId === toPlanId) return;
    const toPlan = plans.find((p) => p.id === toPlanId);
    const next = plans.map((p) => {
      if (p.id === fromPlanId) {
        return { ...p, features: p.features.filter((f) => f !== featureKey) };
      }
      if (p.id === toPlanId) {
        return p.features.includes(featureKey) ? p : { ...p, features: [...p.features, featureKey] };
      }
      return p;
    });
    onSavePlans(next);
    notify(`Moved "${FEATURE_BY_KEY[featureKey].shortLabel}" to ${toPlan?.name || "target plan"}`);
  }

  async function handleToggleCoreClassification(featureKey: ExistingFeatureKey) {
    const isCore = coreFeatureKeys.includes(featureKey);
    const next = isCore ? coreFeatureKeys.filter((key) => key !== featureKey) : [...coreFeatureKeys, featureKey];
    try {
      await onSaveCoreFeatureKeys(next);
      notify(`${FEATURE_BY_KEY[featureKey].shortLabel} marked as ${isCore ? "optional" : "Core Practice"}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save feature classification.");
    }
  }

  function handleSavePlanEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan || !editingPlan.name.trim()) return;

    const next = plans.map((p) => {
      if (p.id === editingPlan.id) return editingPlan;
      if (editingPlan.recommended) return { ...p, recommended: false };
      return p;
    });
    onSavePlans(next);
    notify(`Updated "${editingPlan.name}" plan details`);
    setEditingPlan(null);
  }

  function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!newPlanName.trim()) return;

    const newPlan: DynamicPlan = {
      id: `plan-${Date.now()}`,
      name: newPlanName.trim(),
      summary: newPlanSummary.trim() || "Custom clinic plan configured from Super Admin.",
      recommended: false,
      limits: {
        doctors: newDoctorsLimit,
        receptionists: newReceptionistsLimit,
        pharmacists: newPharmacistsLimit,
      },
      features: newPlanFeatures,
    };

    onSavePlans([...plans, newPlan]);
    setShowNewPlanModal(false);
    setNewPlanName("");
    setNewPlanSummary("");
    notify(`Created new dynamic plan "${newPlan.name}"`);
  }

  function handleDeletePlan(planId: string) {
    if (plans.length <= 1) {
      notify("At least one active plan is required.");
      return;
    }
    const target = plans.find((p) => p.id === planId);
    if (!confirm(`Delete "${target?.name}" plan? Clients on this plan will be reassigned automatically.`)) return;
    onSavePlans(plans.filter((p) => p.id !== planId));
    notify(`Deleted "${target?.name}" plan`);
  }

  return (
    <div className="tab-pane-fade">
      {/* Header Row */}
      <div className="sa-plans-header">
        <div className="sa-plans-heading">
          <span className="sa-plans-eyebrow">SUBSCRIPTION CONFIGURATION</span>
          <h3 className="section-title">Plans &amp; features</h3>
          <p className="section-subtitle">
            Manage plan limits and included features. Changes sync across the app.
          </p>
        </div>

        <div className="sa-plans-actions">
          <button
            type="button"
            className="btn-reload"
            onClick={() => {
              onSavePlans(DEFAULT_DYNAMIC_PLANS);
              notify("Reset plans & features to default Solo / Multi / Full configuration");
            }}
          >
            <IconRefresh size={14} />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            className="btn-quick-leave"
            onClick={() => setShowNewPlanModal(true)}
          >
            <IconPlus size={15} />
            <span>Create New Plan</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="sa-toast">
          <IconCheck size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* Dynamic Plan Cards Grid */}
      <div className="sa-plans-grid">
        {plans.map((plan) => {
          const availableToAdd = EXISTING_FEATURES.filter((ef) => !plan.features.includes(ef.key));
          const selectedToAdd = addFeatureSelections[plan.id] || "";

          return (
            <article key={plan.id} className={`sa-plan-card ${plan.recommended ? "sa-plan-featured" : ""}`}>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h3 className="widget-title" style={{ margin: 0 }}>{plan.name} Plan</h3>
                    {plan.recommended && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "2px 9px",
                          borderRadius: 999,
                          background: "var(--primary)",
                          color: "#fff",
                        }}
                      >
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="widget-subtitle" style={{ margin: "6px 0 0", lineHeight: 1.45 }}>
                    {plan.summary}
                  </p>
                </div>

                <div className="sa-plan-actions">
                  <button
                    type="button"
                    className="action-pill action-pill-notes"
                    style={{ width: "auto", padding: "0 10px" }}
                    onClick={() => setEditingPlan({ ...plan, limits: { ...plan.limits } })}
                    title="Edit plan name, summary & limits"
                  >
                    <IconEdit size={13} />
                    <span>Edit</span>
                  </button>
                  {plans.length > 1 && (
                    <button
                      type="button"
                      className="action-pill-del"
                      onClick={() => handleDeletePlan(plan.id)}
                      title="Delete plan"
                    >
                      <IconTrash size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Role Limits 3-Col Strip */}
              <div className="sa-limits-grid">
                <div className="sa-limit-item">
                  <span>Doctors</span>
                  <strong>{plan.limits.doctors}</strong>
                </div>
                <div className="sa-limit-item">
                  <span>Staff</span>
                  <strong>{plan.limits.receptionists}</strong>
                </div>
                <div className="sa-limit-item">
                  <span>Pharmacy</span>
                  <strong>{plan.limits.pharmacists}</strong>
                </div>
              </div>

              {/* Add Existing Feature Control */}
              <div className="sa-add-feature">
                <select
                  className="admin-select"
                  style={{ flex: 1, minWidth: 0 }}
                  value={selectedToAdd}
                  onChange={(e) =>
                    setAddFeatureSelections((prev) => ({
                      ...prev,
                      [plan.id]: e.target.value as ExistingFeatureKey,
                    }))
                  }
                >
                  <option value="">
                    {availableToAdd.length > 0
                      ? `+ Add existing feature (${availableToAdd.length} left)...`
                      : "All existing features included"}
                  </option>
                  {availableToAdd.map((ef) => (
                    <option key={ef.key} value={ef.key}>
                      {ef.shortLabel} ({ef.category})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-reload"
                  style={{ padding: "8px 14px" }}
                  disabled={!selectedToAdd}
                  onClick={() => handleAddFeatureToPlan(plan.id, selectedToAdd)}
                >
                  Add
                </button>
              </div>

              {/* Assigned Features List */}
              <div className="sa-included-heading">
                <span>Included features</span>
                <span className="sa-count-badge">{plan.features.length}</span>
              </div>
              <div className="sa-feature-list">
                {plan.features.length === 0 ? (
                  <div className="widget-empty-note">No features assigned to this plan yet.</div>
                ) : (
                  plan.features.map((fKey) => {
                    const def = FEATURE_BY_KEY[fKey];
                    if (!def) return null;
                    const otherPlans = plans.filter((op) => op.id !== plan.id && !op.features.includes(fKey));

                    return (
                      <div key={fKey} className="sa-feature-row">
                        <div style={{ minWidth: 0 }}>
                          <div className="sa-feature-title">✓ {def.shortLabel}</div>
                          <div className="sa-feature-cat">{def.category} · {coreFeatureKeys.includes(fKey) ? "Core Practice" : "Optional"}</div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                          {otherPlans.length > 0 && (
                            <select
                              aria-label={`Move ${def.shortLabel}`}
                              className="sa-feature-move"
                              value=""
                              onChange={(e) => {
                                if (e.target.value) handleMoveFeature(plan.id, e.target.value, fKey);
                              }}
                            >
                              <option value="">Move to…</option>
                              {otherPlans.map((op) => (
                                <option key={op.id} value={op.id}>
                                  {op.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            className="sa-feature-remove"
                            title={`Remove ${def.shortLabel}`}
                            aria-label={`Remove ${def.shortLabel} from ${plan.name}`}
                            onClick={() => handleRemoveFeatureFromPlan(plan.id, fKey)}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Interactive Comparison Matrix Table */}
      <div className="admin-table-card sa-feature-matrix">
        <div className="card-table-title-bar" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <h4 className="widget-title" style={{ margin: 0, fontSize: 18 }}>
              Feature comparison
            </h4>
            <span className="results-total-sub sa-matrix-help">
              Select On or Off to change a plan’s access. Changes sync to pricing and feature access.
            </span>
          </div>
          <input
            className="admin-search-input"
            style={{ width: "min(100%, 300px)", padding: "10px 12px", fontSize: 13 }}
            placeholder="Filter existing features..."
            value={matrixSearch}
            onChange={(e) => setMatrixSearch(e.target.value)}
          />
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Existing Platform Feature</th>
                <th>Category</th>
                <th>Classification</th>
                {plans.map((p) => (
                  <th key={p.id} style={{ textAlign: "center" }}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EXISTING_FEATURES.filter((ef) => {
                if (!matrixSearch.trim()) return true;
                const q = matrixSearch.toLowerCase();
                return (
                  ef.label.toLowerCase().includes(q) ||
                  ef.category.toLowerCase().includes(q) ||
                  ef.description.toLowerCase().includes(q)
                );
              }).map((ef) => (
                <tr key={ef.key}>
                  <td>
                    <div className="cell-patient" style={{ gap: 2 }}>
                      <strong style={{ color: "var(--primary-dark)", fontSize: 14 }}>{ef.label}</strong>
                      <span className="patient-meta" style={{ color: "#44476A" }}>{ef.description}</span>
                    </div>
                  </td>
                  <td>
                    <span className="reason-pill">{ef.category}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`sa-feature-class-toggle ${coreFeatureKeys.includes(ef.key) ? "is-core" : "is-optional"}`}
                      onClick={() => handleToggleCoreClassification(ef.key)}
                      aria-label={`Mark ${ef.shortLabel} as ${coreFeatureKeys.includes(ef.key) ? "optional" : "Core Practice"}`}
                    >
                      {coreFeatureKeys.includes(ef.key) ? "Core Practice" : "Optional"}
                    </button>
                  </td>
                  {plans.map((p) => {
                    const enabled = p.features.includes(ef.key);
                    return (
                      <td key={`${p.id}-${ef.key}`} style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => handleToggleFeatureInMatrix(p.id, ef.key)}
                          style={{
                            minWidth: 76,
                            padding: "6px 12px",
                            borderRadius: 8,
                            border: enabled ? "1px solid #A7F3D0" : "1px solid #CBD5E1",
                            background: enabled ? "#ECFDF5" : "#F8FAFC",
                            color: enabled ? "#047857" : "#64748B",
                            fontWeight: 800,
                            fontSize: 12.5,
                            cursor: "pointer",
                          }}
                        >
                          {enabled ? "✓ On" : "— Off"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Plan Modal */}
      {editingPlan && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 130 }}>
          <section className="modal-card" style={{ maxWidth: "540px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Dynamic Plan Settings
                </span>
                <h2 style={{ margin: "2px 0 0" }}>Edit Plan: {editingPlan.name}</h2>
              </div>
              <button type="button" onClick={() => setEditingPlan(null)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePlanEdit} style={{ paddingTop: 18 }}>
              <div className="field">
                <label>Plan Name *</label>
                <input
                  className="input"
                  value={editingPlan.name}
                  onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                  required
                />
              </div>

              <div className="field">
                <label>Plan Summary</label>
                <textarea
                  className="input"
                  rows={2}
                  style={{ height: "auto", padding: 10 }}
                  value={editingPlan.summary}
                  onChange={(e) => setEditingPlan({ ...editingPlan, summary: e.target.value })}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <div className="field">
                  <label>Doctors Limit</label>
                  <input
                    className="input"
                    value={editingPlan.limits.doctors}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, doctors: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Receptionists</label>
                  <input
                    className="input"
                    value={editingPlan.limits.receptionists}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, receptionists: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Pharmacists</label>
                  <input
                    className="input"
                    value={editingPlan.limits.pharmacists}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, pharmacists: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600, color: "var(--primary-dark)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={editingPlan.recommended}
                  onChange={(e) => setEditingPlan({ ...editingPlan, recommended: e.target.checked })}
                />
                <span>Mark as Recommended Plan on public pricing page</span>
              </label>

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setEditingPlan(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                >
                  Save Plan Changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Create New Plan Modal */}
      {showNewPlanModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 130 }}>
          <section className="modal-card" style={{ maxWidth: "620px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Plan Builder
                </span>
                <h2 style={{ margin: "2px 0 0" }}>Create New Dynamic Plan</h2>
              </div>
              <button type="button" onClick={() => setShowNewPlanModal(false)} aria-label="Close">
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePlan} style={{ paddingTop: 18 }}>
              <div className="field">
                <label>Plan Name *</label>
                <input
                  className="input"
                  placeholder="e.g. Enterprise"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label>Summary</label>
                <input
                  className="input"
                  placeholder="Tailored for hospital chains..."
                  value={newPlanSummary}
                  onChange={(e) => setNewPlanSummary(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <div className="field">
                  <label>Doctors</label>
                  <input className="input" value={newDoctorsLimit} onChange={(e) => setNewDoctorsLimit(e.target.value)} />
                </div>
                <div className="field">
                  <label>Receptionists</label>
                  <input className="input" value={newReceptionistsLimit} onChange={(e) => setNewReceptionistsLimit(e.target.value)} />
                </div>
                <div className="field">
                  <label>Pharmacists</label>
                  <input className="input" value={newPharmacistsLimit} onChange={(e) => setNewPharmacistsLimit(e.target.value)} />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 13, fontWeight: 700, color: "var(--primary-dark)", display: "block", marginBottom: 8 }}>
                  Select Existing Features for this Plan
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 220, overflowY: "auto", padding: 12, background: "#FAFBFF", border: "1px solid #E3F3FF", borderRadius: 10 }}>
                  {EXISTING_FEATURES.map((ef) => {
                    const checked = newPlanFeatures.includes(ef.key);
                    return (
                      <label
                        key={ef.key}
                        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--primary-dark)", cursor: "pointer" }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewPlanFeatures((prev) =>
                              checked ? prev.filter((f) => f !== ef.key) : [...prev, ef.key]
                            )
                          }
                        />
                        <span>{ef.shortLabel}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowNewPlanModal(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: "var(--secondary)", color: "#fff", border: "none" }}
                >
                  Create Dynamic Plan
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
