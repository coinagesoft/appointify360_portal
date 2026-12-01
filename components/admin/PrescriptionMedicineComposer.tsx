"use client";

import React, { useId, useRef, useState } from "react";
import {
  IconCheck,
  IconCopy,
  IconEdit,
  IconPlus,
  IconTrash,
} from "./AdminIcons";
import { MedicineInventoryItem, PrescriptionMedicineItem } from "./types";

type MedicineDraft = Omit<PrescriptionMedicineItem, "id">;

const EMPTY_MEDICINE: MedicineDraft = {
  name: "",
  potency: "",
  quantity: "",
  dosageSchedule: "1-0-1",
  timing: "Any time",
  duration: "",
  instructions: "",
};

const DOSAGE_PRESETS = [
  { shortcut: "B", schedule: "1-0-1", title: "Morning and night" },
  { shortcut: "T", schedule: "1-1-1", title: "Morning, afternoon, and night" },
];

interface PrescriptionMedicineComposerProps {
  medicineOptions: MedicineInventoryItem[];
  items: PrescriptionMedicineItem[];
  onChange: (items: PrescriptionMedicineItem[]) => void;
}

export default function PrescriptionMedicineComposer({
  medicineOptions,
  items,
  onChange,
}: PrescriptionMedicineComposerProps) {
  const [draft, setDraft] = useState<MedicineDraft>(EMPTY_MEDICINE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showTips, setShowTips] = useState(false);
  const medicineNameRef = useRef<HTMLInputElement>(null);
  const componentId = useId();
  const medicineIdCounter = useRef(0);

  function createMedicineId() {
    medicineIdCounter.current += 1;
    return `${componentId}-medicine-${medicineIdCounter.current}`;
  }

  function optionValue(medicine: MedicineInventoryItem) {
    return medicine.potency ? `${medicine.name} — ${medicine.potency}` : medicine.name;
  }

  function findInventoryMedicine(value: string) {
    const normalized = value.trim().toLocaleLowerCase();
    return medicineOptions.find((medicine) =>
      medicine.name.toLocaleLowerCase() === normalized ||
      optionValue(medicine).toLocaleLowerCase() === normalized
    );
  }

  function updateDraft(field: keyof MedicineDraft, value: string) {
    setDraft((current) => {
      if (field !== "name") return { ...current, [field]: value };
      const selected = findInventoryMedicine(value);
      return {
        ...current,
        name: value,
        potency: selected?.potency || (value === current.name ? current.potency : ""),
      };
    });
    setError("");
  }

  function cancelEdit() {
    setDraft(EMPTY_MEDICINE);
    setEditingId(null);
    setError("");
  }

  function toggleDose(index: number) {
    const slots = draft.dosageSchedule.split("-");
    while (slots.length < 3) slots.push("0");
    slots[index] = slots[index] === "0" ? "1" : "0";
    updateDraft("dosageSchedule", slots.slice(0, 3).join("-"));
  }

  function applyDosePreset(schedule: string) {
    updateDraft("dosageSchedule", schedule);
  }

  function addMedicine() {
    const inventoryItem = findInventoryMedicine(draft.name);
    if (!inventoryItem) {
      setError("Choose a medicine from the clinic inventory.");
      return;
    }
    if (
      !/^(?:\d+-\d+-\d+|SOS)$/i.test(draft.dosageSchedule) ||
      !draft.timing ||
      !draft.quantity.trim() ||
      !draft.duration.trim()
    ) {
      setError("Complete the dose, food timing, quantity, and duration.");
      return;
    }

    const medicine: PrescriptionMedicineItem = {
      ...draft,
      id: editingId || createMedicineId(),
      name: inventoryItem.name,
      potency: draft.potency.trim() || inventoryItem.potency,
      instructions: draft.instructions?.trim() || "",
    };
    onChange(editingId
      ? items.map((item) => item.id === editingId ? medicine : item)
      : [...items, medicine]
    );
    cancelEdit();
    window.setTimeout(() => medicineNameRef.current?.focus(), 0);
  }

  function editMedicine(medicine: PrescriptionMedicineItem) {
    setEditingId(medicine.id);
    setDraft({
      name: medicine.name,
      potency: medicine.potency,
      quantity: medicine.quantity,
      dosageSchedule: medicine.dosageSchedule,
      timing: medicine.timing,
      duration: medicine.duration,
      instructions: medicine.instructions || "",
    });
    setError("");
    window.setTimeout(() => medicineNameRef.current?.focus(), 0);
  }

  function duplicateMedicine(medicine: PrescriptionMedicineItem) {
    onChange([...items, { ...medicine, id: createMedicineId() }]);
  }

  function deleteMedicine(id: string) {
    onChange(items.filter((item) => item.id !== id));
    if (editingId === id) cancelEdit();
  }

  const selectedInventory = findInventoryMedicine(draft.name);
  const doseParts = draft.dosageSchedule.split("-");

  return (
    <>
      <section className={`rx2-entry${editingId ? " is-editing" : ""}`}>
        <div className="rx2-entry-head">
          <div>
            <h4>{editingId ? "Edit medicine" : "Add medicine"}</h4>
            {editingId && <span className="rx2-edit-pill">Editing prescribed medicine</span>}
          </div>
          <button
            type="button"
            className={`rx2-tips-btn${showTips ? " on" : ""}`}
            onClick={() => setShowTips((current) => !current)}
            aria-expanded={showTips}
          >
            <span>?</span> Tips
          </button>
        </div>

        <div className="rx2-grid">
          <div className="rx-field rx2-name">
            <span>Medicine</span>
            <input
              ref={medicineNameRef}
              className="rx-input"
              list="prescription-medicine-inventory"
              value={draft.name}
              onChange={(event) => updateDraft("name", event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addMedicine();
                }
              }}
              placeholder="Type name, then Enter to add"
              autoComplete="off"
              aria-label="Select medicine from inventory"
            />
            <datalist id="prescription-medicine-inventory">
              {medicineOptions.map((medicine) => (
                <option
                  key={medicine.id}
                  value={optionValue(medicine)}
                  label={`${medicine.form}${medicine.status === "In Stock" ? "" : ` · ${medicine.status}`}`}
                />
              ))}
            </datalist>
            {selectedInventory && (
              <span className="rx2-inventory-status">
                {selectedInventory.form} · {selectedInventory.status}
                {selectedInventory.status === "Out of Stock" && " — verify availability before dispensing"}
              </span>
            )}
          </div>

          <div className="rx-field rx2-potency">
            <span>Potency</span>
            <input
              className="rx-input"
              value={draft.potency}
              onChange={(event) => updateDraft("potency", event.target.value)}
              placeholder="e.g. 30C"
              maxLength={50}
            />
          </div>

          <div className="rx-field rx2-qty">
            <span>Quantity</span>
            <input
              className="rx-input"
              value={draft.quantity}
              onChange={(event) => updateDraft("quantity", event.target.value)}
              placeholder="e.g. 4 pills"
              maxLength={100}
            />
          </div>

          <div className="rx-field rx2-dose">
            <span>Dose <em>M · A · N</em></span>
            <div className="rx2-dose-row">
              <input
                className="rx-input rx2-dose-input"
                value={draft.dosageSchedule}
                onChange={(event) => updateDraft("dosageSchedule", event.target.value)}
                onKeyDown={(event) => {
                  const key = event.key.toLowerCase();
                  if (key === "b" || key === "t") {
                    event.preventDefault();
                    applyDosePreset(key === "b" ? "1-0-1" : "1-1-1");
                  } else if (key === "m" || key === "a" || key === "n") {
                    event.preventDefault();
                    toggleDose(key === "m" ? 0 : key === "a" ? 1 : 2);
                  }
                }}
                aria-label="Dose schedule"
              />
              <div className="rx2-slots" aria-label="Toggle morning, afternoon, and night doses">
                {(["M", "A", "N"] as const).map((slot, index) => (
                  <button
                    key={slot}
                    type="button"
                    className={`rx2-slot${doseParts[index] && doseParts[index] !== "0" ? " on" : ""}`}
                    onClick={() => toggleDose(index)}
                    title={`${slot} dose`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
            <div className="rx2-presets">
              {DOSAGE_PRESETS.map((preset) => (
                <button
                  key={preset.shortcut}
                  type="button"
                  className={`rx2-preset${draft.dosageSchedule === preset.schedule ? " on" : ""}`}
                  title={`${preset.title} (press ${preset.shortcut})`}
                  onClick={() => applyDosePreset(preset.schedule)}
                >
                  {preset.shortcut} · {preset.schedule}
                </button>
              ))}
              <button
                type="button"
                className={`rx2-preset${draft.dosageSchedule.toUpperCase() === "SOS" ? " on" : ""}`}
                onClick={() => applyDosePreset("SOS")}
                title="Use only when required"
              >
                SOS
              </button>
            </div>
          </div>

          <div className="rx-field rx2-food">
            <span>Food <em>A · B · W</em></span>
            <div className="rx2-segment" role="group" aria-label="Food timing">
              {([
                ["Any time", "Any"],
                ["After food", "After"],
                ["Before food", "Before"],
                ["With food", "With"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`rx2-seg${draft.timing === value ? " on" : ""}`}
                  onClick={() => updateDraft("timing", value)}
                  title={value}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rx-field rx2-duration">
            <span>Duration</span>
            <input
              className="rx-input"
              value={draft.duration}
              onChange={(event) => updateDraft("duration", event.target.value)}
              placeholder="e.g. 7 days"
              maxLength={100}
            />
          </div>

          <div className="rx-field rx2-note">
            <span>Special instructions <em>optional</em></span>
            <input
              className="rx-input"
              value={draft.instructions || ""}
              onChange={(event) => updateDraft("instructions", event.target.value)}
              placeholder="e.g. Dissolve under the tongue; avoid mint/coffee 30 min before"
              maxLength={500}
            />
          </div>

          <div className="rx2-actions">
            {editingId && (
              <button type="button" className="rx-btn rx-btn-ghost" onClick={cancelEdit}>
                Cancel
              </button>
            )}
            <button type="button" className="rx2-add-btn" onClick={addMedicine}>
              {editingId ? <IconCheck size={16} /> : <IconPlus size={16} />}
              {editingId ? "Update" : "Add"}
            </button>
          </div>
        </div>

        {error && <p role="alert" className="admin-alert alert-error" style={{ margin: "10px 0 0" }}>{error}</p>}
        {showTips && (
          <div className="rx2-shortcuts">
            <strong>Quick entry:</strong> Select an inventory medicine and press <kbd>Enter</kbd> to add.
            In the dose field, press <kbd>B</kbd> for 1-0-1, <kbd>T</kbd> for 1-1-1, or <kbd>M</kbd>/<kbd>A</kbd>/<kbd>N</kbd> to toggle a time.
            Use <kbd>SOS</kbd> only when required. Low-stock status is shown; this does not dispense or decrement inventory.
          </div>
        )}
      </section>

      <section>
        <div className="rx2-list-head">
          <h4>Prescribed medicines <span className="rx2-count">{items.length}</span></h4>
        </div>
        {items.length === 0 ? (
          <p className="rx2-empty">No medicines added yet. Choose a medicine from inventory above to start the prescription.</p>
        ) : (
          <div className="rx2-table-wrap">
            <table className="rx2-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Medicine</th>
                  <th>Qty</th>
                  <th>Dose</th>
                  <th>Food</th>
                  <th>Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((medicine, index) => (
                  <tr key={medicine.id} className={editingId === medicine.id ? "is-editing" : ""}>
                    <td className="rx2-num">{index + 1}</td>
                    <td>
                      <div className="rx2-med-line">
                        <strong>{medicine.name}</strong>
                        {medicine.potency && <span className="rx2-potency-tag">{medicine.potency}</span>}
                      </div>
                      {medicine.instructions && <div className="rx2-sub">{medicine.instructions}</div>}
                    </td>
                    <td className="rx2-nowrap">{medicine.quantity}</td>
                    <td>
                      <span className="rx2-dose-code">{medicine.dosageSchedule}</span>
                      <div className="rx2-sub">{medicine.dosageSchedule === "SOS" ? "When required" : "M · A · N"}</div>
                    </td>
                    <td className="rx2-food-cell">{medicine.timing}</td>
                    <td className="rx2-nowrap">{medicine.duration}</td>
                    <td>
                      <div className="rx2-row-actions">
                        <button type="button" className="rx2-icon-btn rx2-edit" onClick={() => editMedicine(medicine)} aria-label={`Edit ${medicine.name}`} title="Edit">
                          <IconEdit size={14} />
                        </button>
                        <button type="button" className="rx2-icon-btn" onClick={() => duplicateMedicine(medicine)} aria-label={`Copy ${medicine.name}`} title="Copy">
                          <IconCopy size={14} />
                        </button>
                        <button type="button" className="rx2-icon-btn rx2-del" onClick={() => deleteMedicine(medicine.id)} aria-label={`Delete ${medicine.name}`} title="Delete">
                          <IconTrash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
