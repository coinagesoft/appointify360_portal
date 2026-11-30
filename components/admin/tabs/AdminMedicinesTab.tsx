"use client";

import React, { useState, useMemo } from "react";
import { MedicineInventoryItem } from "../types";
import { useEntitlements } from "@/lib/entitlements-context";
import UpgradeBanner from "../UpgradeBanner";
import {
  IconPlus,
  IconUpload,
  IconCheck,
  IconCross,
  IconRefresh,
} from "../AdminIcons";

interface AdminMedicinesTabProps {
  medicines: MedicineInventoryItem[];
  onAddMedicine: (item: MedicineInventoryItem) => void;
  onUpdateMedicine: (updated: MedicineInventoryItem) => void;
}

export default function AdminMedicinesTab({
  medicines,
  onAddMedicine,
  onUpdateMedicine,
}: AdminMedicinesTabProps) {
  const { canAccess } = useEntitlements();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [restockTarget, setRestockTarget] = useState<MedicineInventoryItem | null>(null);
  const [restockQuantity, setRestockQuantity] = useState("50");
  const [toastMessage, setToastMessage] = useState("");

  const [name, setName] = useState("");
  const [genericName, setGenericName] = useState("");
  const [category, setCategory] = useState("Analgesic & Antipyretic");
  const [form, setForm] = useState<"Tablet" | "Capsule" | "Syrup" | "Injection" | "Ointment" | "Drops">("Tablet");
  const [potency, setPotency] = useState("500 mg");
  const [stock, setStock] = useState("100");
  const [price, setPrice] = useState("5.00");
  const [reorderLevel, setReorderLevel] = useState("30");

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2800);
  }

  const filtered = useMemo(() => {
    return medicines.filter((m) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!m.name.toLowerCase().includes(q) && !m.genericName.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (stockFilter !== "all" && m.status !== stockFilter) return false;
      return true;
    });
  }, [medicines, search, categoryFilter, stockFilter]);

  function handleCreateMedicine(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const currentQty = parseInt(stock, 10) || 0;
    const reorder = parseInt(reorderLevel, 10) || 30;

    const newItem: MedicineInventoryItem = {
      id: `MED-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      genericName: genericName.trim() || name.trim(),
      category,
      form,
      potency,
      currentStock: currentQty,
      unitPrice: parseFloat(price) || 5.0,
      reorderLevel: reorder,
      status: currentQty === 0 ? "Out of Stock" : currentQty <= reorder ? "Low Stock" : "In Stock",
      lastRestocked: "27 Nov 2026",
    };

    onAddMedicine(newItem);
    setShowAddModal(false);
    showToast(`Medicine added: ${newItem.name}`);
    setName("");
    setGenericName("");
  }

  function handleConfirmRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockTarget) return;

    const addQty = parseInt(restockQuantity, 10) || 0;
    const nextQty = restockTarget.currentStock + addQty;

    const updated: MedicineInventoryItem = {
      ...restockTarget,
      currentStock: nextQty,
      status: nextQty > restockTarget.reorderLevel ? "In Stock" : "Low Stock",
      lastRestocked: "27 Nov 2026 (Restocked)",
    };

    onUpdateMedicine(updated);
    setRestockTarget(null);
    showToast(`Restocked ${addQty} units of ${updated.name}`);
  }

  const isPharmacyUnlocked = canAccess("pharmacy");

  return (
    <div className="tab-pane-fade">
      {/* Header Row */}
      <div className="directory-header-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <h3 className="section-title">Medicines &amp; Inventory</h3>
          <p className="section-subtitle">
            Manage pharmacy dispensary stock, potencies, reorder alerts, and bulk CSV imports.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn-reload" onClick={() => setShowImportModal(true)}>
            <IconUpload size={14} />
            <span>Import CSV</span>
          </button>
          <button type="button" className="btn-quick-leave" onClick={() => setShowAddModal(true)}>
            <IconPlus size={15} />
            <span>Add Medicine</span>
          </button>
        </div>
      </div>

      {!isPharmacyUnlocked && (
        <UpgradeBanner
          featureName="Full Pharmacy Inventory Management"
          requiredPlan="Multi"
          description="Stock alerts, low-stock reorder thresholds, restock tracking, and the dedicated Pharmacist role are included in the Multi & Full Plans."
        />
      )}

      {/* Filter Bar */}
      <div className="table-controls-bar">
        <div className="search-box-wrap">
          <input
            className="admin-search-input"
            placeholder="Search medicine brand or generic composition..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="admin-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="all">All Categories</option>
          <option value="Analgesic & Antipyretic">Analgesic &amp; Antipyretic</option>
          <option value="Macrolide Antibiotic">Macrolide Antibiotic</option>
          <option value="Proton Pump Inhibitor (Antacid)">Proton Pump Inhibitor</option>
          <option value="Antihistamine (Anti-allergic)">Antihistamine</option>
          <option value="Antidiabetic (Biguanide)">Antidiabetic</option>
          <option value="Antihypertensive (ARB)">Antihypertensive</option>
          <option value="Antitussive Cough Syrup">Cough Syrup</option>
        </select>

        <select className="admin-select" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
          <option value="all">All Stock Statuses</option>
          <option value="In Stock">In Stock</option>
          <option value="Low Stock">Low Stock</option>
          <option value="Out of Stock">Out of Stock</option>
        </select>
      </div>

      {toastMessage && (
        <div
          style={{
            padding: "10px 16px",
            background: "#ECFDF5",
            color: "#065F46",
            borderRadius: "10px",
            border: "1px solid #A7F3D0",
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

      {/* Table Card */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <h4 className="widget-title" style={{ margin: 0, fontSize: 16 }}>
            Medicine Catalog ({filtered.length})
          </h4>
          <span className="results-total-sub">Real-time dispensary stock levels</span>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Medicine Brand</th>
                <th>Generic Name</th>
                <th>Form &amp; Potency</th>
                <th>Category</th>
                <th>Stock</th>
                <th>Price</th>
                <th>Reorder</th>
                <th>Status</th>
                <th className="th-actions">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="cell-patient">
                      <strong style={{ color: "var(--primary-dark)" }}>{m.name}</strong>
                      <span className="patient-meta">Restocked: {m.lastRestocked || "20 Nov 2026"}</span>
                    </div>
                  </td>
                  <td>{m.genericName}</td>
                  <td>
                    <span className="reason-pill">
                      {m.form} &bull; {m.potency}
                    </span>
                  </td>
                  <td><span className="patient-meta">{m.category}</span></td>
                  <td>
                    <strong style={{ color: m.currentStock === 0 ? "#E11D48" : m.currentStock <= m.reorderLevel ? "var(--cta)" : "var(--primary-dark)" }}>
                      {m.currentStock} units
                    </strong>
                  </td>
                  <td>₹{m.unitPrice.toFixed(2)}</td>
                  <td>{m.reorderLevel}</td>
                  <td>
                    <span className={`payment-pill ${m.status === "In Stock" ? "pill-paid" : m.status === "Low Stock" ? "pill-pending" : "pill-refunded"}`}>
                      {m.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="action-pill action-pill-notes"
                      onClick={() => setRestockTarget(m)}
                    >
                      <IconRefresh size={13} />
                      <span>Restock</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Medicine Modal */}
      {showAddModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "560px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Dispensary Master
                </span>
                <h2 style={{ fontSize: "19px", margin: "2px 0 0" }}>Add Medicine to Inventory</h2>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateMedicine} style={{ padding: "20px 24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Brand / Trade Name *</label>
                  <input className="input" placeholder="e.g. Augmentin" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Generic Composition</label>
                  <input className="input" placeholder="e.g. Amoxicillin + Clav" value={genericName} onChange={(e) => setGenericName(e.target.value)} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                <div className="field">
                  <label>Formulation</label>
                  <select className="select" value={form} onChange={(e) => setForm(e.target.value as any)}>
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Drops">Drops</option>
                  </select>
                </div>
                <div className="field">
                  <label>Potency / Strength</label>
                  <input className="input" placeholder="e.g. 500 mg" value={potency} onChange={(e) => setPotency(e.target.value)} />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="Analgesic & Antipyretic">Analgesic</option>
                    <option value="Macrolide Antibiotic">Antibiotic</option>
                    <option value="Proton Pump Inhibitor (Antacid)">Antacid</option>
                    <option value="Antihistamine (Anti-allergic)">Antihistamine</option>
                    <option value="Antidiabetic (Biguanide)">Antidiabetic</option>
                    <option value="Antihypertensive (ARB)">Antihypertensive</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginBottom: "20px" }}>
                <div className="field">
                  <label>Initial Stock Units</label>
                  <input className="input" type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
                </div>
                <div className="field">
                  <label>Unit Price (₹)</label>
                  <input className="input" type="number" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} />
                </div>
                <div className="field">
                  <label>Reorder Alert Level</label>
                  <input className="input" type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} />
                </div>
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--secondary)", color: "#fff", border: "none" }}>
                  Save to Inventory
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "440px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Restock Inventory
                </span>
                <h2 style={{ fontSize: "18px", margin: "2px 0 0" }}>{restockTarget.name}</h2>
              </div>
              <button type="button" onClick={() => setRestockTarget(null)}>
                <IconCross size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} style={{ padding: "20px 24px" }}>
              <div className="clinic-status-box" style={{ marginBottom: 16 }}>
                <div>Current Stock: <strong>{restockTarget.currentStock} units</strong></div>
                <div>Potency: <strong>{restockTarget.form} &bull; {restockTarget.potency}</strong></div>
              </div>

              <div className="field" style={{ marginBottom: "20px" }}>
                <label>Add Units to Stock</label>
                <input className="input" type="number" value={restockQuantity} onChange={(e) => setRestockQuantity(e.target.value)} required />
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setRestockTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ background: "var(--primary)", color: "#fff", border: "none" }}>
                  Confirm Restock
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Import CSV Modal */}
      {showImportModal && (
        <div className="modal-backdrop" role="presentation" style={{ zIndex: 120 }}>
          <section className="modal-card" style={{ maxWidth: "480px", width: "95%" }}>
            <div className="modal-heading">
              <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--cta)", textTransform: "uppercase" }}>
                  Batch Catalog
                </span>
                <h2 style={{ fontSize: "18px", margin: "2px 0 0" }}>Import Medicines from CSV</h2>
              </div>
              <button type="button" onClick={() => setShowImportModal(false)}>
                <IconCross size={18} />
              </button>
            </div>

            <div style={{ padding: "24px" }}>
              <div
                style={{
                  border: "2px dashed #D8DCFA",
                  borderRadius: "14px",
                  padding: "36px 20px",
                  textAlign: "center",
                  background: "#FAFBFF",
                  marginBottom: "18px",
                }}
              >
                <IconUpload size={32} />
                <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--primary-dark)", margin: "10px 0 4px" }}>
                  Drag &amp; Drop CSV / Excel File Here
                </p>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Supports CSV with Name, Potency, Form, Stock, UnitPrice columns
                </span>
                <div style={{ marginTop: "14px" }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setShowImportModal(false);
                      showToast("12 sample medicines imported into inventory");
                    }}
                  >
                    Select File From Device
                  </button>
                </div>
              </div>

              <div className="modal-actions" style={{ justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowImportModal(false)}>Close</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
