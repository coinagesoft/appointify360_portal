"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { MedicineInventoryItem, PrescriptionMedicineItem } from "./types";

/* ------------------------------------------------------------------
   Change these lists to match your clinic.
------------------------------------------------------------------- */
const FOOD_OPTIONS = ["Any time", "After food", "Before food", "With food"];
const DOSE_OPTIONS = ["1-0-1", "1-1-1", "1-0-0", "0-1-0", "0-0-1", "1-1-0", "0-1-1", "SOS"];
const DURATION_OPTIONS = ["3 days", "5 days", "7 days", "10 days", "15 days", "1 month", "2 months", "3 months"];
const POTENCY_OPTIONS = ["Q", "3X", "6X", "6C", "12C", "30C", "200C", "1M", "10M"];

const DEFAULT_DOSE = "1-0-1";
const DEFAULT_FOOD = "Any time";
const DEFAULT_DURATION = "7 days";
const DEFAULT_QUANTITY = "4 pills";

/* ---------- helpers ---------- */

type CatalogueEntry = { name: string; potency: string };

function uid() {
  return `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function optionInfo(option: MedicineInventoryItem) {
  const record = option as unknown as Record<string, unknown>;
  const name =
    typeof record.name === "string" ? record.name :
    typeof record.medicineName === "string" ? record.medicineName : "";
  const potency = typeof record.potency === "string" ? record.potency : "";
  return { name: name.trim(), potency: potency.trim() };
}

/** "30C, 200C" -> ["30C", "200C"] */
function splitPotencies(text: string) {
  return text.split(/[,/|;]+/).map((part) => part.trim()).filter(Boolean);
}

function keyOf(name: string, potency: string) {
  return `${name.trim().toLowerCase()}|${potency.trim().toLowerCase()}`;
}

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** "Arnica 30C" -> { name: "Arnica", potency: "30C" } */
function splitPotency(text: string) {
  const match = text.trim().match(/^(.*\S)\s+(\d{1,3}\s?(?:C|CH|X|LM|M)|Q)$/i);
  if (!match) return { name: text.trim(), potency: "" };
  return { name: match[1].trim(), potency: match[2].replace(/\s+/g, "").toUpperCase() };
}

/** "1-0-1" -> "Morning + Night" */
function doseHelp(dose: string) {
  const value = dose.trim();
  if (/^sos$/i.test(value)) return "Only when needed";
  const parts = value.split("-").map((part) => part.trim());
  if (parts.length !== 3) return "";
  const names = ["Morning", "Afternoon", "Night"];
  return names.filter((_, index) => parts[index] && parts[index] !== "0").join(" + ");
}

/* ---------- component ---------- */

interface PrescriptionMedicineComposerProps {
  medicineOptions: MedicineInventoryItem[];
  items: PrescriptionMedicineItem[];
  onChange: (items: PrescriptionMedicineItem[]) => void;
  autoFocus?: boolean;
}

export default function PrescriptionMedicineComposer({
  medicineOptions,
  items,
  onChange,
  autoFocus = false,
}: PrescriptionMedicineComposerProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const doseRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [potency, setPotency] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState("");
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());

  // These stay as the doctor sets them and apply to the next medicine added
  const [dose, setDose] = useState(DEFAULT_DOSE);
  const [food, setFood] = useState(DEFAULT_FOOD);
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);

  // One entry per medicine + potency, so "Graphites 30C, 200C" becomes two choices
  const catalogue = useMemo<CatalogueEntry[]>(() => {
    const seen = new Set<string>();
    const entries: CatalogueEntry[] = [];
    for (const option of medicineOptions) {
      const { name, potency: optionPotency } = optionInfo(option);
      if (!name) continue;
      const list = splitPotencies(optionPotency);
      for (const value of list.length ? list : [""]) {
        const key = keyOf(name, value);
        if (seen.has(key)) continue;
        seen.add(key);
        entries.push({ name, potency: value });
      }
    }
    return entries;
  }, [medicineOptions]);

  const potenciesByName = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const entry of catalogue) {
      if (!entry.potency) continue;
      const key = entry.name.toLowerCase();
      map.set(key, [...(map.get(key) || []), entry.potency]);
    }
    return map;
  }, [catalogue]);

  const suggestions = useMemo(() => {
    const tokens = normalize(query).split(" ").filter(Boolean);
    if (tokens.length === 0) return [];
    const matches = catalogue.filter((entry) => {
      const text = `${entry.name} ${entry.potency}`.toLowerCase();
      return tokens.every((token) => text.includes(token));
    });
    const startsWith = (entry: CatalogueEntry) => (entry.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1);
    return matches.sort((a, b) => startsWith(a) - startsWith(b)).slice(0, 8);
  }, [catalogue, query]);

  const typedLooksNew =
    Boolean(query.trim()) &&
    !suggestions.some((entry) => normalize(`${entry.name} ${entry.potency}`) === normalize(query));

  // Step 1: choose the name. Nothing is added yet; focus moves to Dose.
  function chooseName(rawName: string, knownPotency = "") {
    const parsed = knownPotency ? { name: rawName.trim(), potency: knownPotency } : splitPotency(rawName);
    if (!parsed.name) return;
    setQuery(parsed.name);
    setPotency(parsed.potency);
    setOpen(false);
    setNotice("");
    window.setTimeout(() => {
      doseRef.current?.focus();
      doseRef.current?.select();
    }, 0);
  }

  // Step 2: add it with the details chosen in the row.
  function addMedicine() {
    const name = query.trim();
    if (!name) return;
    const chosenPotency = potency.trim();

    if (items.some((item) => keyOf(item.name, item.potency) === keyOf(name, chosenPotency))) {
      setNotice(`${name}${chosenPotency ? ` ${chosenPotency}` : ""} is already in the list.`);
      return;
    }

    const medicine = {
      id: uid(),
      name,
      potency: chosenPotency,
      dosageSchedule: dose.trim() || DEFAULT_DOSE,
      timing: food || DEFAULT_FOOD,
      duration: duration.trim() || DEFAULT_DURATION,
      quantity: quantity.trim() || DEFAULT_QUANTITY,
    } as PrescriptionMedicineItem;

    onChange([...items, medicine]);
    setQuery("");
    setPotency("");
    setOpen(false);
    setActive(0);
    setNotice("");
    inputRef.current?.focus();
  }

  function pickSuggestion(index: number) {
    const entry = suggestions[index];
    if (entry) chooseName(entry.name, entry.potency);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const lastIndex = Math.max(typedLooksNew ? suggestions.length : suggestions.length - 1, 0);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((current) => Math.min(current + 1, lastIndex));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, 0));
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (active < suggestions.length && suggestions[active]) pickSuggestion(active);
      else chooseName(query);
    }
  }

  // Enter inside a detail field adds the medicine
  function addOnEnter(event: React.KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      addMedicine();
    }
  }

  function updateItem(id: string, patch: Partial<PrescriptionMedicineItem>) {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeItem(id: string) {
    onChange(items.filter((item) => item.id !== id));
  }

  function removeAll() {
    if (window.confirm("Remove all medicines from this prescription?")) onChange([]);
  }

  function toggleNote(id: string) {
    setOpenNotes((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="rxc">
      <style>{`
        .rxc { --cols: 32px minmax(150px, 1.5fr) 108px 84px 118px 100px 92px 76px; }
        .rxc * { box-sizing: border-box; }

        .rxc-card { background: #fff; border: 1px solid #DDE1F5; border-radius: 14px; overflow: hidden; box-shadow: 0 1px 3px rgba(30,41,59,.06); }
        .rxc-card-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; }
        .rxc-card-head h4 { margin: 0; font-size: 15px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px; }
        .rxc-count { min-width: 22px; padding: 0 8px; border-radius: 999px; background: #0060D0; color: #fff; font-size: 12px; font-weight: 700; line-height: 22px; text-align: center; }
        .rxc-link { background: none; border: none; color: #DC2626; font-size: 12.5px; font-weight: 600; cursor: pointer; }

        /* ---- add strip ---- */
        .rxc-strip { background: #F6F7FF; border-top: 1px solid #E6E9FA; border-bottom: 1px solid #E6E9FA; padding: 12px 14px; }
        .rxc-grid { display: grid; grid-template-columns: var(--cols); gap: 8px; align-items: end; }
        .rxc-name-field { grid-column: 1 / 4; position: relative; }
        .rxc-lab { display: block; font-size: 10.5px; font-weight: 700; color: #64748b; margin-bottom: 4px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
        .rxc-in { width: 100%; height: 40px; padding: 0 11px; font-size: 14px; color: #1e293b; border: 1.5px solid #DDE1F5; border-radius: 10px; background: #fff; outline: none; font-family: inherit; }
        .rxc-in:focus { border-color: #0060D0; box-shadow: 0 0 0 3px rgba(67,56,202,.12); }
        .rxc-name-field .rxc-in { font-size: 14.5px; }
        .rxc-add-btn { width: 100%; height: 40px; border: none; border-radius: 10px; background: #16A34A; color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; white-space: nowrap; }
        .rxc-add-btn:hover { background: #15803D; }
        .rxc-add-btn:disabled { background: #CBD5E1; cursor: not-allowed; }
        .rxc-notice { margin-top: 10px; padding: 7px 11px; border-radius: 8px; background: #FEF3C7; color: #92400E; font-size: 12.5px; }

        .rxc-drop { position: absolute; z-index: 60; left: 0; right: 0; top: calc(100% + 4px); background: #fff; border: 1px solid #D6E5F0; border-radius: 12px; box-shadow: 0 14px 32px rgba(15,23,42,.18); max-height: 300px; overflow-y: auto; padding: 5px; }
        .rxc-opt { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 12px; border: none; background: transparent; border-radius: 8px; font-size: 14px; text-align: left; cursor: pointer; }
        .rxc-opt:hover, .rxc-opt.on { background: #E3F3FF; }
        .rxc-opt small { color: #0060D0; font-size: 12px; font-weight: 700; background: #E0E4FF; padding: 2px 8px; border-radius: 999px; }
        .rxc-opt.typed { color: #15803D; font-weight: 600; }

        /* ---- table ---- */
        .rxc-scroll { max-height: max(230px, calc(100vh - 560px)); overflow: auto; scrollbar-width: thin; }
        .rxc-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .rxc-scroll::-webkit-scrollbar-thumb { background: #CBD2EE; border-radius: 8px; }
        .rxc-table { min-width: 800px; }
        .rxc-line { display: grid; grid-template-columns: var(--cols); gap: 8px; align-items: center; }
        .rxc-thead { position: sticky; top: 0; z-index: 2; background: #fff; border-bottom: 1px solid #E6E9FA; padding: 9px 14px; font-size: 10.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: .04em; }
        .rxc-row { padding: 8px 14px; border-bottom: 1px solid #F0F2FC; }
        .rxc-row:last-child { border-bottom: none; }
        .rxc-row:hover { background: #FAFBFF; }

        .rxc-num { width: 24px; height: 24px; border-radius: 50%; background: #E3F3FF; color: #0060D0; font-weight: 700; font-size: 12px; display: grid; place-items: center; }
        .rxc-med { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
        .rxc-name { font-weight: 700; font-size: 14.5px; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .rxc-sub { font-size: 11.5px; color: #64748b; min-height: 14px; }

        .rxc-cell { width: 100%; height: 36px; padding: 0 9px; font-size: 13.5px; color: #1e293b; border: 1px solid #E8EBF8; border-radius: 8px; background: #FCFCFF; outline: none; font-family: inherit; }
        .rxc-cell:hover { border-color: #C7CCF5; background: #fff; }
        .rxc-cell:focus { border-color: #0060D0; background: #fff; box-shadow: 0 0 0 3px rgba(67,56,202,.10); }
        .rxc-cell.bad { border-color: #F87171; background: #FEF2F2; }
        .rxc-cell.warn { border-color: #F59E0B; background: #FFFBEB; color: #92400E; font-weight: 600; }
        select.rxc-cell, select.rxc-in { appearance: none; -webkit-appearance: none; padding-right: 26px; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path d='M1 1l4 4 4-4' fill='none' stroke='%2364748b' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/></svg>"); background-repeat: no-repeat; background-position: right 9px center; }

        .rxc-actions { display: flex; justify-content: flex-end; gap: 4px; }
        .rxc-icon { width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; cursor: pointer; font-size: 15px; line-height: 1; color: #64748b; }
        .rxc-icon:hover { background: #E3F3FF; color: #0060D0; }
        .rxc-icon.on { background: #E3F3FF; color: #0060D0; }
        .rxc-icon.x { color: #DC2626; font-size: 19px; }
        .rxc-icon.x:hover { background: #FEE2E2; }
        .rxc-note-in { margin: 7px 0 0 40px; width: calc(100% - 40px); height: 36px; padding: 0 10px; font-size: 13px; border: 1px solid #E8EBF8; border-radius: 8px; background: #fff; outline: none; font-family: inherit; }
        .rxc-note-in:focus { border-color: #0060D0; }

        .rxc-empty { padding: 26px 16px; text-align: center; color: #64748b; font-size: 13.5px; }

        @media (max-width: 900px) {
          .rxc-grid { grid-template-columns: repeat(4, 1fr); }
          .rxc-name-field { grid-column: 1 / -1; }
          .rxc-btn-cell { grid-column: 1 / -1; }
        }
      `}</style>

      <datalist id={`${listId}-dose`}>{DOSE_OPTIONS.map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id={`${listId}-duration`}>{DURATION_OPTIONS.map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id={`${listId}-potency`}>{POTENCY_OPTIONS.map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id={`${listId}-pot-new`}>
        {(potenciesByName.get(query.trim().toLowerCase()) || POTENCY_OPTIONS).map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>

      <section className="rxc-card">
        <div className="rxc-card-head">
          <h4>
            Medicines
            {items.length > 0 && <span className="rxc-count">{items.length}</span>}
          </h4>
          {items.length > 1 && <button type="button" className="rxc-link" onClick={removeAll}>Remove all</button>}
        </div>

        {/* ===== Add a medicine: choose the name, set the details, then add ===== */}
        <div className="rxc-strip">
          <div className="rxc-grid">
            <div className="rxc-name-field">
              <label className="rxc-lab" htmlFor={`${listId}-name`}>Medicine name</label>
              <input
                id={`${listId}-name`}
                ref={inputRef}
                className="rxc-in"
                value={query}
                autoFocus={autoFocus}
                placeholder="Search medicine, then press Enter to choose it"
                autoComplete="off"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                  setActive(0);
                  setNotice("");
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => window.setTimeout(() => setOpen(false), 120)}
                onKeyDown={handleKeyDown}
              />
              {open && query.trim() && (
                <div className="rxc-drop" role="listbox">
                  {suggestions.map((entry, index) => (
                    <button
                      key={keyOf(entry.name, entry.potency)}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      className={`rxc-opt${index === active ? " on" : ""}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pickSuggestion(index)}
                    >
                      <span>{entry.name}</span>
                      {entry.potency && <small>{entry.potency}</small>}
                    </button>
                  ))}
                  {typedLooksNew && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={active === suggestions.length}
                      className={`rxc-opt typed${active === suggestions.length ? " on" : ""}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseName(query)}
                    >
                      Use “{query.trim()}” as typed
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="rxc-lab" htmlFor={`${listId}-p`}>Potency</label>
              <input
                id={`${listId}-p`}
                className="rxc-in"
                list={`${listId}-pot-new`}
                value={potency}
                placeholder="e.g. 30C"
                onChange={(event) => setPotency(event.target.value)}
                onKeyDown={addOnEnter}
              />
            </div>
            <div>
              <label className="rxc-lab" htmlFor={`${listId}-d`}>Dose</label>
              <input
                id={`${listId}-d`}
                ref={doseRef}
                className="rxc-in"
                list={`${listId}-dose`}
                value={dose}
                title={doseHelp(dose)}
                onChange={(event) => setDose(event.target.value)}
                onKeyDown={addOnEnter}
              />
            </div>
            <div>
              <label className="rxc-lab" htmlFor={`${listId}-f`}>Food</label>
              <select id={`${listId}-f`} className="rxc-in" value={food} onChange={(event) => setFood(event.target.value)}>
                {FOOD_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>
            <div>
              <label className="rxc-lab" htmlFor={`${listId}-du`}>Duration</label>
              <input
                id={`${listId}-du`}
                className="rxc-in"
                list={`${listId}-duration`}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                onKeyDown={addOnEnter}
              />
            </div>
            <div>
              <label className="rxc-lab" htmlFor={`${listId}-q`}>Qty</label>
              <input
                id={`${listId}-q`}
                className="rxc-in"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                onKeyDown={addOnEnter}
              />
            </div>
            <div className="rxc-btn-cell">
              <button type="button" className="rxc-add-btn" disabled={!query.trim()} onClick={addMedicine}>
                Add
              </button>
            </div>
          </div>
          {notice && <div className="rxc-notice" role="status">{notice}</div>}
        </div>

        {/* ===== Medicines table ===== */}
        {items.length === 0 ? (
          <div className="rxc-empty">
            No medicines yet. Search a name above and press <strong>Enter</strong>, set the details, then click <strong>Add</strong>. You can also copy from the last visit.
          </div>
        ) : (
          <div className="rxc-scroll">
            <div className="rxc-table">
              <div className="rxc-line rxc-thead" aria-hidden="true">
                <span>#</span>
                <span>Medicine</span>
                <span>Potency</span>
                <span>Dose</span>
                <span>Food</span>
                <span>Duration</span>
                <span>Qty</span>
                <span />
              </div>

              {items.map((item, index) => {
                const noteOpen = openNotes.has(item.id) || Boolean(item.instructions);
                const choices = splitPotencies(item.potency);
                const unresolved = choices.length > 1; // e.g. "30C, 200C": doctor must pick one
                const knownPotencies = potenciesByName.get(item.name.toLowerCase());
                return (
                  <div key={item.id} className="rxc-row">
                    {knownPotencies && (
                      <datalist id={`${listId}-p-${item.id}`}>
                        {knownPotencies.map((value) => <option key={value} value={value} />)}
                      </datalist>
                    )}
                    <div className="rxc-line">
                      <span className="rxc-num">{index + 1}</span>

                      <div className="rxc-med">
                        <span className="rxc-name" title={item.name}>{item.name}</span>
                        <span className="rxc-sub">{doseHelp(item.dosageSchedule)}</span>
                      </div>

                      {unresolved ? (
                        <select
                          className="rxc-cell warn"
                          aria-label={`Choose potency for ${item.name}`}
                          value=""
                          onChange={(event) => {
                            if (event.target.value) updateItem(item.id, { potency: event.target.value });
                          }}
                        >
                          <option value="">Choose…</option>
                          {choices.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      ) : (
                        <input
                          className="rxc-cell"
                          aria-label={`Potency for ${item.name}`}
                          list={knownPotencies ? `${listId}-p-${item.id}` : `${listId}-potency`}
                          value={item.potency}
                          placeholder="—"
                          onChange={(event) => updateItem(item.id, { potency: event.target.value })}
                        />
                      )}

                      <input
                        className={`rxc-cell${item.dosageSchedule.trim() ? "" : " bad"}`}
                        aria-label={`Dose for ${item.name}`}
                        list={`${listId}-dose`}
                        value={item.dosageSchedule}
                        onChange={(event) => updateItem(item.id, { dosageSchedule: event.target.value })}
                      />

                      <select
                        className={`rxc-cell${item.timing ? "" : " bad"}`}
                        aria-label={`Food timing for ${item.name}`}
                        value={item.timing}
                        onChange={(event) =>
                          updateItem(item.id, { timing: event.target.value as PrescriptionMedicineItem["timing"] })
                        }
                      >
                        {!FOOD_OPTIONS.includes(item.timing) && <option value={item.timing}>{item.timing || "Choose…"}</option>}
                        {FOOD_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
                      </select>

                      <input
                        className={`rxc-cell${item.duration.trim() ? "" : " bad"}`}
                        aria-label={`Duration for ${item.name}`}
                        list={`${listId}-duration`}
                        value={item.duration}
                        onChange={(event) => updateItem(item.id, { duration: event.target.value })}
                      />

                      <input
                        className={`rxc-cell${item.quantity.trim() ? "" : " bad"}`}
                        aria-label={`Quantity for ${item.name}`}
                        value={item.quantity}
                        onChange={(event) => updateItem(item.id, { quantity: event.target.value })}
                      />

                      <div className="rxc-actions">
                        <button
                          type="button"
                          className={`rxc-icon${noteOpen ? " on" : ""}`}
                          title="Add a special note"
                          aria-label={`Note for ${item.name}`}
                          onClick={() => toggleNote(item.id)}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="rxc-icon x"
                          title="Remove"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeItem(item.id)}
                        >
                          ×
                        </button>
                      </div>
                    </div>

                    {noteOpen && (
                      <input
                        className="rxc-note-in"
                        placeholder="Special note, e.g. dissolve under the tongue"
                        value={item.instructions || ""}
                        onChange={(event) => updateItem(item.id, { instructions: event.target.value || undefined })}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}