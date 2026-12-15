"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { MedicineInventoryItem } from "../types";
import { IconPlus, IconUpload, IconCheck, IconCross, IconRefresh, IconPill, IconTrash } from "../AdminIcons";

/* ---------------------------------------------------------------------------
   Small local icons so this file does not depend on extra exports from AdminIcons.
--------------------------------------------------------------------------- */
function Svg({ size = 16, children }: { size?: number; children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const SearchIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></Svg>
);
const FilterIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></Svg>
);
const EditIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></Svg>
);
const DownloadIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></Svg>
);
const TagIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></Svg>
);
const BottleIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M9 2h6v3l2 3v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8l2-3z" /><line x1="7" y1="12" x2="17" y2="12" /></Svg>
);
const SheetIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></Svg>
);

const COMMON_POTENCY_OPTIONS = ["Q", "3X", "6X", "12X", "6C", "12C", "30C", "200C", "1M", "10M", "50M", "CM"];
const MEDICINE_FORMS = [
  "Dilution",
  "Globules / Pills",
  "Mother Tincture (Q)",
  "Biochemic / Trituration",
  "Tablets",
  "Drops",
  "Ointment",
  "Syrup",
  "Other",
];
const TOAST_MS = 2800;

interface FormState {
  id?: string;
  name: string;
  potency: string;
  form: string;
  category: string;
  customCategory?: string;
  notes: string;
}

const emptyFormState: FormState = {
  name: "",
  potency: "",
  form: "",
  category: "General",
  customCategory: "",
  notes: "",
};

interface CategoryRecord {
  id: string;
  name: string;
  description: string;
}

interface CategoryFormState {
  id?: string;
  name: string;
  description: string;
}

interface ImportMedicineRow {
  name: string;
  potency?: string;
  form?: string;
  category?: string;
  notes?: string;
}

/* ---- tiny CSV helpers (no spreadsheet library needed) ---- */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, idx) => [h, (r[idx] ?? "").trim()])));
}

function downloadCsv(filename: string, rows: Record<string, string | number>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function findVal(row: Record<string, string>, ...aliases: string[]): string {
  const keys = Object.keys(row);
  for (const a of aliases) {
    const key = keys.find((k) => k.trim().toLowerCase() === a.toLowerCase());
    if (key && row[key] !== undefined) return String(row[key]).trim();
  }
  return "";
}

interface AdminMedicinesTabProps {
  medicines: MedicineInventoryItem[];
  categories: CategoryRecord[];
  onAddMedicine: (item: MedicineInventoryItem) => Promise<boolean>;
  onUpdateMedicine: (updated: MedicineInventoryItem) => Promise<boolean>;
  onDeleteMedicine: (id: string) => Promise<boolean>;
  onAddCategory: (category: Omit<CategoryRecord, "id">) => Promise<boolean>;
  onUpdateCategory: (category: CategoryRecord) => Promise<boolean>;
  onDeleteCategory: (id: string) => Promise<boolean>;
}

export default function AdminMedicinesTab({
  medicines: allMedicines,
  categories: persistedCategories,
  onAddMedicine,
  onUpdateMedicine,
  onDeleteMedicine,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: AdminMedicinesTabProps) {
  // Notes are kept in the source medicine record; this state only tracks unsaved edits.
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const medicines = allMedicines;

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formFilter, setFormFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"name_asc" | "name_desc" | "category" | "recent">("name_asc");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Categories
  const categories = persistedCategories;
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>({ name: "", description: "" });
  const [categorySearchQuery, setCategorySearchQuery] = useState("");

  // Sample templates dropdown
  const [isSampleDropdownOpen, setIsSampleDropdownOpen] = useState(false);
  const sampleDropdownRef = useRef<HTMLDivElement | null>(null);

  // Add / Edit medicine drawer
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [isCustomCategoryMode, setIsCustomCategoryMode] = useState(false);

  // Import drawer (tabbed)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importTab, setImportTab] = useState<"medicines" | "categories">("medicines");
  const [importRows, setImportRows] = useState<ImportMedicineRow[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importCategoryRows, setImportCategoryRows] = useState<Array<{ name: string; description?: string }>>([]);
  const [importCategoryFileName, setImportCategoryFileName] = useState("");
  const categoryFileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState("");
  const [toastKind, setToastKind] = useState<"success" | "error">("success");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function showToast(msg: string, kind: "success" | "error" = "success") {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastKind(kind);
    setToastMessage(msg);
    toastTimer.current = setTimeout(() => setToastMessage(""), TOAST_MS);
  }
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  // Close sample dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sampleDropdownRef.current && !sampleDropdownRef.current.contains(event.target as Node)) {
        setIsSampleDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Available categories = saved categories + categories used by medicines
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => c.name.trim() && set.add(c.name.trim()));
    medicines.forEach((m) => m.category && m.category.trim() && set.add(m.category.trim()));
    if (set.size === 0) set.add("General");
    return Array.from(set).sort();
  }, [categories, medicines]);

  const categoryCount = (name: string) =>
    medicines.filter((m) => m.category.toLowerCase() === name.toLowerCase()).length;

  const notesOf = (m: MedicineInventoryItem) =>
    notesById[m.id] ?? (m.genericName && m.genericName !== m.name ? m.genericName : "");

  // Filtered & sorted medicines
  const filteredMedicines = useMemo(() => {
    let result = [...medicines];
    const q = searchQuery.trim().toLowerCase();

    if (q) {
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.potency.toLowerCase().includes(q) ||
          m.form.toLowerCase().includes(q) ||
          (notesById[m.id] ?? m.genericName ?? "").toLowerCase().includes(q)
      );
    }
    if (categoryFilter !== "all") {
      result = result.filter((m) => m.category.toLowerCase() === categoryFilter.toLowerCase());
    }
    if (formFilter !== "all") {
      result = result.filter((m) => m.form.toLowerCase().includes(formFilter.toLowerCase()));
    }

    const order = (m: MedicineInventoryItem) => allMedicines.indexOf(m);
    result.sort((a, b) => {
      if (sortBy === "name_asc") return a.name.localeCompare(b.name);
      if (sortBy === "name_desc") return b.name.localeCompare(a.name);
      if (sortBy === "category") return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
      return order(b) - order(a); // recent
    });
    return result;
  }, [medicines, allMedicines, notesById, searchQuery, categoryFilter, formFilter, sortBy]);

  const filteredCategories = useMemo(() => {
    const q = categorySearchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
  }, [categories, categorySearchQuery]);

  // Pagination
  const totalItems = filteredMedicines.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedMedicines = useMemo(
    () => filteredMedicines.slice(startIndex, endIndex),
    [filteredMedicines, startIndex, endIndex]
  );

  const getPageNumbers = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    if (safeCurrentPage <= 4) return [1, 2, 3, 4, 5, "...", totalPages];
    if (safeCurrentPage >= totalPages - 3) {
      return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "...", safeCurrentPage - 1, safeCurrentPage, safeCurrentPage + 1, "...", totalPages];
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" || categoryFilter !== "all" || formFilter !== "all" || sortBy !== "name_asc";

  const handleResetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setFormFilter("all");
    setSortBy("name_asc");
    setCurrentPage(1);
  };

  async function ensureCategory(name: string, knownNames?: Set<string>) {
    const clean = name.trim();
    if (
      !clean ||
      categories.some((category) => category.name.toLowerCase() === clean.toLowerCase()) ||
      knownNames?.has(clean.toLowerCase())
    ) {
      return true;
    }
    const saved = await onAddCategory({ name: clean, description: "" });
    if (!saved) {
      showToast("Could not save medicine category. Check the API error and try again.", "error");
    } else {
      knownNames?.add(clean.toLowerCase());
    }
    return saved;
  }

  // ---------------------------------------------------------------- medicine CRUD
  const handleOpenAdd = () => {
    setIsCustomCategoryMode(false);
    setFormState({ ...emptyFormState, category: availableCategories[0] || "General", customCategory: "" });
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (med: MedicineInventoryItem) => {
    setIsCustomCategoryMode(false);
    setFormState({
      id: med.id,
      name: med.name,
      potency: med.potency,
      form: med.form,
      category: med.category,
      customCategory: "",
      notes: notesOf(med),
    });
    setIsFormModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = formState.name.trim();
    if (!name) {
      showToast("Please enter a medicine name.", "error");
      return;
    }
    const finalCategory =
      isCustomCategoryMode && formState.customCategory?.trim()
        ? formState.customCategory.trim()
        : formState.category.trim();
    const form = formState.form.trim() as MedicineInventoryItem["form"];
    if (!(await ensureCategory(finalCategory))) return;

    if (formState.id) {
      const existing = allMedicines.find((m) => m.id === formState.id);
      if (existing) {
        const saved = await onUpdateMedicine({
          ...existing,
          name,
          potency: formState.potency.trim(),
          form,
          category: finalCategory,
          genericName: formState.notes.trim(),
          notes: formState.notes.trim(),
        });
        if (!saved) {
          showToast("Could not update medicine. Check the API error and try again.", "error");
          return;
        }
        setNotesById((prev) => ({ ...prev, [existing.id]: formState.notes.trim() }));
      } else {
        showToast("Medicine not found.", "error");
        return;
      }
      showToast(`Medicine "${name}" updated successfully.`);
    } else {
      const id = "";
      const saved = await onAddMedicine({
        id,
        name,
        genericName: formState.notes.trim(),
        notes: formState.notes.trim(),
        category: finalCategory,
        form,
        potency: formState.potency.trim(),
        currentStock: 0,
        unitPrice: 0,
        reorderLevel: 0,
        status: "Not Tracked",
      });
      if (!saved) {
        showToast("Could not add medicine. Check the API error and try again.", "error");
        return;
      }
      if (formState.notes.trim()) setNotesById((prev) => ({ ...prev, [id]: formState.notes.trim() }));
      showToast(`Medicine "${name}" added to database without inventory tracking.`);
    }
    setIsFormModalOpen(false);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete "${name}" from the medicine database?`)) return;
    if (!(await onDeleteMedicine(id))) {
      showToast("Could not delete medicine. Check the API error and try again.", "error");
      return;
    }
    showToast(`Medicine "${name}" removed from database.`);
  };

  const togglePotency = (potencyVal: string) => {
    const current = formState.potency.split(",").map((p) => p.trim()).filter(Boolean);
    const next = current.includes(potencyVal) ? current.filter((p) => p !== potencyVal) : [...current, potencyVal];
    setFormState((prev) => ({ ...prev, potency: next.join(", ") }));
  };

  // ---------------------------------------------------------------- category CRUD
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = categoryForm.name.trim();
    if (!name) {
      showToast("Please enter a category name.", "error");
      return;
    }
    const clash = categories.some(
      (c) => c.id !== categoryForm.id && c.name.toLowerCase() === name.toLowerCase()
    );
    if (clash) {
      showToast("This category already exists.", "error");
      return;
    }

    if (categoryForm.id) {
      const updated = {
        id: categoryForm.id,
        name,
        description: categoryForm.description.trim(),
      };
      if (!(await onUpdateCategory(updated))) {
        showToast("Could not update category. Check the API error and try again.", "error");
        return;
      }
      showToast(`Category "${name}" updated successfully.`);
    } else {
      const added = await onAddCategory({ name, description: categoryForm.description.trim() });
      if (!added) {
        showToast("Could not add category. Check the API error and try again.", "error");
        return;
      }
      showToast(`Category "${name}" added successfully.`);
    }
    setCategoryForm({ name: "", description: "" });
  };

  const handleDeleteCategory = async (cat: CategoryRecord) => {
    const count = categoryCount(cat.name);
    const remedyNote =
      count > 0 ? ` Note: ${count} remedies currently under this category will be reassigned to "General".` : "";
    if (!window.confirm(`Are you sure you want to delete category "${cat.name}"?${remedyNote}`)) return;

    if (!(await onDeleteCategory(cat.id))) {
      showToast("Could not delete category. Check the API error and try again.", "error");
      return;
    }
    if (categoryForm.id === cat.id) setCategoryForm({ name: "", description: "" });
    showToast(`Category "${cat.name}" deleted.`);
  };

  // ---------------------------------------------------------------- CSV import / export
  const handleMedicineFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    try {
      const json = parseCsv(await file.text());
      if (json.length === 0) {
        showToast("The selected file contains no data.", "error");
        setImportRows([]);
        return;
      }
      const parsed = json
        .map((row) => ({
          name: findVal(row, "name", "medicine name", "medicine", "remedy", "remedy name", "item"),
          potency: findVal(row, "potency", "potencies", "power", "potency list"),
          form: findVal(row, "form", "type", "preparation", "dosage form"),
          category: findVal(row, "category", "class", "group", "therapeutic class", "clinical category") || "General",
          notes: findVal(row, "notes", "indications", "note", "description", "usage", "comments", "notes / indications"),
        }))
        .filter((item) => item.name.length > 0);
      if (parsed.length === 0) {
        showToast('Could not find a "Medicine Name" or "Name" column in the file.', "error");
        setImportRows([]);
        return;
      }
      setImportRows(parsed);
      showToast(`Found ${parsed.length} remedies ready for import.`);
    } catch {
      showToast("Failed to read the file. Please check the format.", "error");
    }
  };

  const handleCategoryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportCategoryFileName(file.name);
    try {
      const json = parseCsv(await file.text());
      if (json.length === 0) {
        showToast("The selected file contains no category data.", "error");
        setImportCategoryRows([]);
        return;
      }
      const parsed = json
        .map((row) => ({
          name: findVal(row, "category name", "category", "name", "group name", "therapeutic class", "group"),
          description: findVal(row, "description", "notes", "indications", "key focus", "description / key focus", "details"),
        }))
        .filter((item) => item.name.length > 0);
      if (parsed.length === 0) {
        showToast('Could not find a "Category Name" or "Category" column in the file.', "error");
        setImportCategoryRows([]);
        return;
      }
      setImportCategoryRows(parsed);
      showToast(`Found ${parsed.length} categories ready for import.`);
    } catch {
      showToast("Failed to read the file. Please check the format.", "error");
    }
  };

  const handleCommitMedicineImport = async () => {
    if (importRows.length === 0) {
      showToast("No valid medicine rows to import.", "error");
      return;
    }
    let added = 0;
    let updated = 0;
    let failed = 0;
    const importedCategories = new Set(categories.map((category) => category.name.toLowerCase()));
    for (const row of importRows) {
      const form = row.form || "";
      const category = row.category || "General";
      if (!(await ensureCategory(category, importedCategories))) {
        failed += 1;
        continue;
      }
      const existing = medicines.find((m) => m.name.toLowerCase() === row.name.toLowerCase());
      if (existing) {
        const saved = await onUpdateMedicine({
          ...existing,
          potency: row.potency || existing.potency,
          form: form || existing.form,
          category,
          genericName: row.notes || existing.genericName,
          notes: row.notes || existing.notes,
        });
        if (!saved) {
          failed += 1;
          continue;
        }
        updated += 1;
      } else {
        const saved = await onAddMedicine({
          id: "",
          name: row.name,
          genericName: row.notes || "",
          notes: row.notes || "",
          category,
          form,
          potency: row.potency || "",
          currentStock: 0,
          unitPrice: 0,
          reorderLevel: 0,
          status: "Not Tracked",
        });
        if (!saved) {
          failed += 1;
          continue;
        }
        added += 1;
      }
    }
    showToast(
      `Import ${failed ? "partially completed" : "completed"}: ${added} added, ${updated} updated, ${failed} failed.`,
      failed ? "error" : "success"
    );
    if (failed === 0) {
      setIsImportModalOpen(false);
      setImportRows([]);
      setImportFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCommitCategoryImport = async () => {
    if (importCategoryRows.length === 0) {
      showToast("No valid category rows to import.", "error");
      return;
    }
    let added = 0;
    let updated = 0;
    let failed = 0;
    for (const row of importCategoryRows) {
      const existing = categories.find((category) => category.name.toLowerCase() === row.name.toLowerCase());
      const saved = existing
        ? await onUpdateCategory({ ...existing, description: row.description || existing.description })
        : await onAddCategory({ name: row.name, description: row.description || "" });
      if (!saved) {
        failed += 1;
      } else if (existing) {
        updated += 1;
      } else {
        added += 1;
      }
    }
    showToast(
      `Import ${failed ? "partially completed" : "completed"}: ${added} added, ${updated} updated, ${failed} failed.`,
      failed ? "error" : "success"
    );
    if (failed === 0) {
      setIsImportModalOpen(false);
      setImportCategoryRows([]);
      setImportCategoryFileName("");
      if (categoryFileInputRef.current) categoryFileInputRef.current.value = "";
    }
  };

  const handleDownloadMedicineTemplate = () => {
    downloadCsv("Clinic_Medicines_Sample_Template.csv", [
      { "Medicine Name": "Arnica Montana", Potency: "30C, 200C, 1M", Form: "Dilution", Category: "Trauma & Injury", "Notes / Indications": "Soreness, blunt trauma, post-injury bruises, bleeding, muscular fatigue" },
      { "Medicine Name": "Hamamelis Virginiana", Potency: "Q, 30C, 200C", Form: "Mother Tincture (Q)", Category: "Piles & Haemorrhoids", "Notes / Indications": "Bleeding piles, venous congestion, passive haemorrhage, rectal soreness" },
      { "Medicine Name": "Aesculus Hippocastanum", Potency: "30C, 200C", Form: "Dilution", Category: "Piles & Haemorrhoids", "Notes / Indications": "Painful blind piles, dry sensation as if rectum full of sticks, severe backache" },
      { "Medicine Name": "Ratanhia Peruviana", Potency: "30C, 200C", Form: "Dilution", Category: "Fissure & Fistula", "Notes / Indications": "Anal fissures, burning rectal pain for hours after hard stool, knife-like pain" },
      { "Medicine Name": "Silicea (Silica)", Potency: "6X, 12X, 30C", Form: "Biochemic / Trituration", Category: "Fissure & Fistula", "Notes / Indications": "Fistula in ano, promotes resolution of abscesses, hard straining stools" },
      { "Medicine Name": "Nux Vomica", Potency: "30C, 200C", Form: "Dilution", Category: "Digestive & Gastric", "Notes / Indications": "Ineffectual urging to stool, acidity, dyspepsia, sedentary lifestyle" },
    ]);
    showToast("Sample Medicines Template (.csv) downloaded successfully.");
    setIsSampleDropdownOpen(false);
  };

  const handleDownloadCategoryTemplate = () => {
    downloadCsv("Clinic_Categories_Sample_Template.csv", [
      { "Category Name": "Piles & Haemorrhoids", "Description / Key Focus": "Internal & external piles, bleeding piles, venous congestion, and rectal fullness" },
      { "Category Name": "Fissure & Fistula", "Description / Key Focus": "Anal fissures, burning rectal pain, anal fistulae, perianal abscesses & suppuration" },
      { "Category Name": "Constipation & Bowel Health", "Description / Key Focus": "Chronic constipation, sluggish bowels, hard dry stools, and ineffectual stool urging" },
      { "Category Name": "Digestive & Gastric", "Description / Key Focus": "Hyperacidity, dyspepsia, heartburn, flatulence, bloating, and liver remedies" },
      { "Category Name": "Trauma & Injury", "Description / Key Focus": "Soreness, blunt physical trauma, bruises, lacerations, and post-procedure healing" },
    ]);
    showToast("Sample Categories Template (.csv) downloaded successfully.");
    setIsSampleDropdownOpen(false);
  };

  const handleExportCsv = () => {
    if (medicines.length === 0) {
      showToast("No medicines to export.", "error");
      return;
    }
    downloadCsv(
      `Clinic_Medicines_${new Date().toISOString().slice(0, 10)}.csv`,
      medicines.map((m, idx) => ({
        "Sr No": idx + 1,
        "Medicine Name": m.name,
        Potency: m.potency,
        Form: m.form,
        Category: m.category,
        Notes: notesOf(m),
      }))
    );
    showToast(`Exported ${medicines.length} medicines to CSV.`);
  };

  const menuItemStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "8px 12px",
    borderRadius: "6px",
    border: "none",
    background: "transparent",
    color: "#1E293B",
    fontSize: "13px",
    fontWeight: 500,
    cursor: "pointer",
    textAlign: "left",
  };

  return (
    <div className="tab-pane-fade">
      {/* Top Header Card */}
      <div className="directory-header-row">
        <div>
          <h3 className="section-title">Medicine &amp; Remedy Database</h3>
          <p className="section-subtitle">
            Configure clinic remedies, potencies, formulations, and therapeutic categories. Configured remedies are automatically suggested when writing prescriptions.
          </p>
        </div>

        <div className="appt-header-actions" style={{ flexWrap: "wrap", gap: "8px" }}>
          <button type="button" className="btn-admin-primary" onClick={handleOpenAdd} title="Add a new medicine manually">
            <IconPlus />
            <span>Add Medicine</span>
          </button>

          <button
            type="button"
            className="btn-reload"
            onClick={() => setIsCategoryModalOpen(true)}
            style={{ background: "#E3F3FF", borderColor: "#D6E5F0", color: "#0060D0" }}
            title="Manage Categories: Add manually, edit, delete, or import from a spreadsheet"
          >
            <TagIcon size={14} />
            <span>Categories ({categories.length || availableCategories.length})</span>
          </button>

          <button
            type="button"
            className="btn-reload"
            onClick={() => {
              setImportTab("medicines");
              setIsImportModalOpen(true);
            }}
            style={{ background: "#ECFDF5", borderColor: "#A7F3D0", color: "#047857" }}
            title="Import medicines or categories from a CSV spreadsheet"
          >
            <IconUpload size={14} />
            <span>Import CSV</span>
          </button>

          {/* Sample Templates Dropdown */}
          <div ref={sampleDropdownRef} style={{ position: "relative" }}>
            <button
              type="button"
              className="btn-reload"
              onClick={() => setIsSampleDropdownOpen(!isSampleDropdownOpen)}
              style={{ background: "#EFF6FF", borderColor: "#BFDBFE", color: "#0060D0" }}
              title="Download sample CSV templates with guidance on what to put"
            >
              <SheetIcon size={14} />
              <span>Sample Templates ▾</span>
            </button>

            {isSampleDropdownOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 4px)",
                  right: 0,
                  zIndex: 40,
                  background: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "10px",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
                  minWidth: "240px",
                  padding: "6px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div style={{ padding: "6px 10px", fontSize: "11px", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Doctor Sample Templates (.csv)
                </div>
                <button
                  type="button"
                  onClick={handleDownloadMedicineTemplate}
                  style={menuItemStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#F1F5F9")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <BottleIcon size={15} />
                  <div>
                    <div style={{ fontWeight: 600 }}>Medicines Template</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B" }}>Remedy columns &amp; potencies</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCategoryTemplate}
                  style={menuItemStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#F1F5F9")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <TagIcon size={15} />
                  <div>
                    <div style={{ fontWeight: 600 }}>Categories Template</div>
                    <div style={{ fontSize: "11.5px", color: "#64748B" }}>Therapeutic groups &amp; focus descriptions</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button type="button" className="btn-reload" onClick={handleExportCsv} title="Export all medicines to a CSV file">
            <DownloadIcon size={14} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => showToast("Medicine database refreshed")}
            className="btn-reload"
            title="Refresh medicine database"
          >
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 4 Remedy KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-box"><BottleIcon size={22} /></div>
          <div className="kpi-info">
            <span className="kpi-label">Total Remedies</span>
            <strong className="kpi-value">{medicines.length}</strong>
            <span className="kpi-meta">Remedies in clinic database</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)", color: "#059669" }}>
            <IconPill size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Dilutions</span>
            <strong className="kpi-value">{medicines.filter((m) => m.form.toLowerCase().includes("dilution")).length}</strong>
            <span className="kpi-meta">Potentized liquid remedies</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)", color: "#EA580C" }}>
            <BottleIcon size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Mother Tinctures &amp; Salts</span>
            <strong className="kpi-value">
              {medicines.filter((m) => m.form.toLowerCase().includes("tincture") || m.form.toLowerCase().includes("biochemic")).length}
            </strong>
            <span className="kpi-meta">Q tinctures &amp; biochemic salts</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: "linear-gradient(135deg, #E3F3FF 0%, #E3F3FF 100%)", color: "#0060D0" }}>
            <TagIcon size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Therapeutic Categories</span>
            <strong className="kpi-value">{availableCategories.length}</strong>
            <span className="kpi-meta">Clinical therapeutic groups</span>
          </div>
        </div>
      </div>

      {/* Search and Filters Toolbar Card */}
      <div className="directory-toolbar-card">
        <div className="directory-toolbar-grid appt-toolbar-grid" style={{ alignItems: "center" }}>
          <div className="search-input-wrap">
            <span className="search-icon-box" aria-hidden="true"><SearchIcon size={16} /></span>
            <input
              type="text"
              className="directory-search-input"
              placeholder="Search by remedy name, category, potencies, or clinical notes..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn-clear-search"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                title="Clear search query"
              >
                <IconCross />
              </button>
            )}
          </div>

          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true"><IconPill size={14} /></span>
            <select
              className="directory-filter-select"
              value={formFilter}
              onChange={(e) => {
                setFormFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Forms</option>
              <option value="dilution">Dilution</option>
              <option value="mother tincture">Mother Tincture (Q)</option>
              <option value="globules">Globules / Pellets</option>
              <option value="biochemic">Biochemic / Trituration</option>
              <option value="tablet">Tablets</option>
              <option value="ointment">Ointment</option>
            </select>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div className="filter-select-wrap" style={{ flex: 1, minWidth: "170px" }}>
              <span className="filter-icon-box" aria-hidden="true"><FilterIcon size={14} /></span>
              <select
                className="directory-filter-select"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="all">All Categories ({availableCategories.length})</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setIsCategoryModalOpen(true)}
              title="Manage Categories (Add manually, Edit, Delete, Import CSV)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                height: "42px",
                padding: "0 12px",
                borderRadius: "10px",
                background: "#E3F3FF",
                border: "1px solid #D6E5F0",
                color: "#0060D0",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <TagIcon size={13} />
              <span>Manage</span>
            </button>
          </div>

          <div className="filter-select-wrap">
            <select
              className="directory-filter-select sort-select"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as typeof sortBy);
                setCurrentPage(1);
              }}
            >
              <option value="name_asc">Sort: Name (A to Z)</option>
              <option value="name_desc">Sort: Name (Z to A)</option>
              <option value="category">Sort: Category</option>
              <option value="recent">Sort: Recently Added</option>
            </select>
          </div>
        </div>

        <div className="directory-results-row">
          <span>
            Showing <strong>{totalItems > 0 ? `${startIndex + 1}–${endIndex}` : 0}</strong> of{" "}
            <strong>{totalItems}</strong> remedy item{totalItems === 1 ? "" : "s"}
            {medicines.length > totalItems && (
              <span className="results-total-sub"> ({medicines.length} total in clinic database)</span>
            )}
          </span>
          {hasActiveFilters && (
            <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
              <IconCross />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Medicines Table Card */}
      <div className="admin-table-card">
        {filteredMedicines.length === 0 ? (
          <div className="admin-empty-state">
            <div className="admin-empty-icon"><BottleIcon size={28} /></div>
            <h4>No Medicines Found</h4>
            <p>
              {hasActiveFilters
                ? "No remedies match your chosen filters. Try resetting your search filters."
                : 'No medicines have been added yet. Click "+ Add Medicine" or "Import CSV" to get started.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
                Reset Filters
              </button>
            ) : (
              <button type="button" className="btn-admin-primary" onClick={handleOpenAdd}>
                <IconPlus />
                <span>Add First Medicine</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px" }}>#</th>
                    <th>Remedy Name</th>
                    <th>Form</th>
                    <th>Common Potencies</th>
                    <th>Category</th>
                    <th>Clinical Notes / Indications</th>
                    <th className="th-actions-meds">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedMedicines.map((med, index) => (
                    <tr key={med.id}>
                      <td>
                        <span style={{ fontSize: "12px", color: "#94A3B8", fontWeight: 600 }}>{startIndex + index + 1}</span>
                      </td>
                      <td>
                        <strong style={{ color: "var(--ink)", fontSize: "14px" }}>{med.name}</strong>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "12px", background: "#F1F5F9", color: "#334155", fontSize: "12px", fontWeight: 500 }}>
                          {med.form}
                        </span>
                      </td>
                      <td>
                        {med.potency ? (
                          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                            {med.potency.split(",").map((p, i) => (
                              <span key={i} style={{ padding: "2px 7px", borderRadius: "6px", background: "#EEF2FF", color: "var(--primary)", fontSize: "11.5px", fontWeight: 600 }}>
                                {p.trim()}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: "#94A3B8", fontSize: "12px" }}>—</span>
                        )}
                      </td>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 9px", borderRadius: "12px", background: "#E3F3FF", color: "#0060D0", fontSize: "12px", fontWeight: 600 }}>
                          <TagIcon size={11} />
                          {med.category || "General"}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{ fontSize: "12.5px", color: "#475569", maxWidth: "320px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                          title={notesOf(med)}
                        >
                          {notesOf(med) || "—"}
                        </span>
                      </td>
                      <td className="td-actions" style={{ textAlign: "center" }}>
                        <div className="action-pill-group" style={{ justifyContent: "center" }}>
                          <button type="button" className="action-pill action-pill-edit" title="Edit remedy or potencies" onClick={() => handleOpenEdit(med)}>
                            <EditIcon size={13} />
                            <span>Edit</span>
                          </button>
                          <button type="button" className="action-pill action-pill-del" title="Delete medicine from database" onClick={() => handleDelete(med.id, med.name)}>
                            <IconTrash size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            {totalItems > 0 && (
              <div className="admin-pagination-bar">
                <div className="pagination-info-wrap">
                  <span>
                    Showing <strong>{startIndex + 1}</strong> &ndash; <strong>{endIndex}</strong> of{" "}
                    <strong>{totalItems}</strong> remedies
                  </span>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "12px", color: "#64748B" }}>Rows per page:</span>
                    <select
                      className="pagination-size-select"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                    >
                      <option value={10}>10</option>
                      <option value={15}>15</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>

                <div className="pagination-nav">
                  <button type="button" className="pagination-btn" disabled={safeCurrentPage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} title="Previous page">
                    &lsaquo; Prev
                  </button>
                  {getPageNumbers().map((p, idx) =>
                    p === "..." ? (
                      <span key={`ellipsis-${idx}`} className="pagination-ellipsis">&hellip;</span>
                    ) : (
                      <button type="button" key={`page-${p}`} className={`pagination-btn ${safeCurrentPage === p ? "active" : ""}`} onClick={() => setCurrentPage(Number(p))}>
                        {p}
                      </button>
                    )
                  )}
                  <button type="button" className="pagination-btn" disabled={safeCurrentPage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} title="Next page">
                    Next &rsaquo;
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* =====================  CATEGORY MANAGEMENT DRAWER  ===================== */}
      {isCategoryModalOpen && (
        <div className="admin-drawer-overlay" role="dialog" aria-modal="true" onClick={() => setIsCategoryModalOpen(false)}>
          <aside className="admin-drawer-panel" style={{ width: "min(640px, 100vw)" }} onClick={(e) => e.stopPropagation()}>
            <header className="drawer-header">
              <div className="drawer-title-wrap">
                <span className="drawer-icon-badge" style={{ background: "#E3F3FF", color: "#0060D0" }}>
                  <TagIcon size={22} />
                </span>
                <div>
                  <h3>Medicine Categories Manager</h3>
                  <p className="drawer-subtitle">Add categories manually, import from CSV, or organize clinical groups.</p>
                </div>
              </div>
              <button type="button" className="btn-drawer-close" onClick={() => setIsCategoryModalOpen(false)} aria-label="Close">
                <IconCross />
              </button>
            </header>

            <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflowY: "auto", padding: "20px", gap: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", padding: "12px 16px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setImportTab("categories");
                      setIsCategoryModalOpen(false);
                      setIsImportModalOpen(true);
                    }}
                    style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 12px", borderRadius: "8px", background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#047857", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                  >
                    <IconUpload size={13} />
                    <span>Import Categories CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCategoryTemplate}
                    style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 12px", borderRadius: "8px", background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#0060D0", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                  >
                    <DownloadIcon size={13} />
                    <span>Download Sample Template</span>
                  </button>
                </div>
                <span style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>{categories.length} Categories Saved</span>
              </div>

              <div style={{ background: "#FFFFFF", border: categoryForm.id ? "2px solid #0060D0" : "1px solid #E2E8F0", borderRadius: "12px", padding: "16px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <strong style={{ fontSize: "13.5px", color: "var(--ink)" }}>
                    {categoryForm.id ? "✏️ Edit / Rename Category" : "➕ Add Category Manually"}
                  </strong>
                  {categoryForm.id && (
                    <button
                      type="button"
                      onClick={() => setCategoryForm({ name: "", description: "" })}
                      style={{ background: "none", border: "none", color: "#64748B", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveCategory} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <label className="rx-field" style={{ margin: 0 }}>
                    <span style={{ fontSize: "12.5px" }}>Category Name *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Piles & Haemorrhoids, Fissure & Fistula, Constipation"
                      value={categoryForm.name}
                      onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                    />
                  </label>
                  <label className="rx-field" style={{ margin: 0 }}>
                    <span style={{ fontSize: "12.5px" }}>Description / Clinical Focus (Optional)</span>
                    <input
                      type="text"
                      placeholder="e.g. Bleeding, painful piles, venous congestion, anal prolapse"
                      value={categoryForm.description}
                      onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                    />
                  </label>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                    {categoryForm.id && (
                      <button type="button" className="rx-btn rx-btn-ghost" onClick={() => setCategoryForm({ name: "", description: "" })} style={{ height: "36px", padding: "0 14px", fontSize: "12.5px" }}>
                        Cancel
                      </button>
                    )}
                    <button type="submit" className="rx-btn rx-btn-primary" style={{ height: "36px", padding: "0 16px", fontSize: "12.5px", background: "#0060D0", borderColor: "#0060D0" }}>
                      {categoryForm.id ? "Save Changes" : "+ Add Category"}
                    </button>
                  </div>
                </form>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <strong style={{ fontSize: "13px", color: "var(--ink)" }}>Existing Categories</strong>
                  <div style={{ width: "220px" }}>
                    <input
                      type="text"
                      placeholder="Search categories..."
                      value={categorySearchQuery}
                      onChange={(e) => setCategorySearchQuery(e.target.value)}
                      style={{ width: "100%", padding: "6px 10px", fontSize: "12px", borderRadius: "6px", border: "1px solid #CBD5E1" }}
                    />
                  </div>
                </div>

                <div style={{ border: "1px solid #E2E8F0", borderRadius: "10px", overflow: "hidden", maxHeight: "340px", overflowY: "auto" }}>
                  {filteredCategories.length === 0 ? (
                    <div style={{ padding: "24px", textAlign: "center", color: "#64748B", fontSize: "13px" }}>
                      No categories found. Use the form above to add one.
                    </div>
                  ) : (
                    <table className="admin-table" style={{ fontSize: "12.5px" }}>
                      <thead>
                        <tr>
                          <th>Category Name</th>
                          <th>Focus / Description</th>
                          <th style={{ width: "85px", textAlign: "center" }}>Remedies</th>
                          <th style={{ width: "90px", textAlign: "right" }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCategories.map((cat) => {
                          const count = categoryCount(cat.name);
                          return (
                            <tr key={cat.id}>
                              <td><strong style={{ color: "var(--ink)" }}>{cat.name}</strong></td>
                              <td><span style={{ color: "#64748B", fontSize: "12px" }}>{cat.description || "—"}</span></td>
                              <td style={{ textAlign: "center" }}>
                                <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "10px", background: count > 0 ? "#EEF2FF" : "#F1F5F9", color: count > 0 ? "var(--primary)" : "#94A3B8", fontWeight: 600, fontSize: "11px" }}>
                                  {count} med{count === 1 ? "" : "s"}
                                </span>
                              </td>
                              <td style={{ textAlign: "right" }}>
                                <div style={{ display: "inline-flex", gap: "6px" }}>
                                  <button type="button" className="action-pill action-pill-edit" style={{ minWidth: "30px", width: "30px", height: "30px", padding: 0 }} title="Edit category" onClick={() => setCategoryForm({ id: cat.id, name: cat.name, description: cat.description })}>
                                    <EditIcon size={13} />
                                  </button>
                                  <button type="button" className="action-pill action-pill-del" style={{ width: "30px", height: "30px", padding: 0 }} title="Delete category" onClick={() => handleDeleteCategory(cat)}>
                                    <IconTrash size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div style={{ marginTop: "auto", paddingTop: "16px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end" }}>
                <button type="button" className="rx-btn rx-btn-primary" onClick={() => setIsCategoryModalOpen(false)}>
                  Done
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* =====================  ADD / EDIT MEDICINE DRAWER  ===================== */}
      {isFormModalOpen && (
        <div className="admin-drawer-overlay" role="dialog" aria-modal="true" onClick={() => setIsFormModalOpen(false)}>
          <aside className="admin-drawer-panel" style={{ width: "min(580px, 100vw)" }} onClick={(e) => e.stopPropagation()}>
            <header className="drawer-header">
              <div className="drawer-title-wrap">
                <span className="drawer-icon-badge" style={{ background: "#E3F3FF", color: "var(--primary)" }}>
                  <BottleIcon size={22} />
                </span>
                <div>
                  <h3>{formState.id ? "Edit / Rename Medicine" : "Add New Medicine"}</h3>
                  <p className="drawer-subtitle">
                    {formState.id
                      ? `Update configuration or rename ${formState.name}.`
                      : "Add a remedy to the database for instant prescription suggestions."}
                  </p>
                </div>
              </div>
              <button type="button" className="btn-drawer-close" onClick={() => setIsFormModalOpen(false)} aria-label="Close">
                <IconCross />
              </button>
            </header>

            <form onSubmit={handleSaveForm} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflowY: "auto", padding: "22px", gap: "16px" }}>
              <label className="rx-field">
                <span>Medicine / Remedy Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Arnica Montana, Hamamelis, Nux Vomica, Aesculus"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  autoFocus
                />
              </label>

              <div className="rx-row-2">
                <label className="rx-field">
                  <span>Form / Preparation</span>
                  <select value={formState.form} onChange={(e) => setFormState({ ...formState, form: e.target.value })}>
                    {MEDICINE_FORMS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>

                <div className="rx-field">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>Category</span>
                    <button
                      type="button"
                      onClick={() => setIsCustomCategoryMode(!isCustomCategoryMode)}
                      style={{ background: "none", border: "none", color: "var(--primary)", fontSize: "11px", fontWeight: 600, cursor: "pointer", padding: 0 }}
                    >
                      {isCustomCategoryMode ? "Choose Existing" : "+ Type New Category"}
                    </button>
                  </div>

                  {isCustomCategoryMode ? (
                    <input
                      type="text"
                      placeholder="Type new category name..."
                      value={formState.customCategory || ""}
                      onChange={(e) => setFormState({ ...formState, customCategory: e.target.value })}
                      autoFocus
                    />
                  ) : (
                    <select
                      value={formState.category}
                      onChange={(e) => {
                        if (e.target.value === "__NEW__") setIsCustomCategoryMode(true);
                        else setFormState({ ...formState, category: e.target.value });
                      }}
                    >
                      {availableCategories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                      <option value="__NEW__">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="rx-field">
                <span>Common Potencies (Quick Toggle)</span>
                <div className="rx-chips" style={{ marginBottom: "8px" }}>
                  {COMMON_POTENCY_OPTIONS.map((p) => {
                    const isSelected = formState.potency
                      .split(",")
                      .map((x) => x.trim().toLowerCase())
                      .includes(p.toLowerCase());
                    return (
                      <button type="button" key={p} className={`rx-chip ${isSelected ? "on" : ""}`} onClick={() => togglePotency(p)}>
                        {p}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="Custom potencies (comma separated, e.g. 30C, 200C, 1M, Q)"
                  value={formState.potency}
                  onChange={(e) => setFormState({ ...formState, potency: e.target.value })}
                />
              </div>

              <label className="rx-field">
                <span>Clinical Notes / Key Indications (Optional)</span>
                <textarea
                  rows={4}
                  placeholder="e.g. Bleeding piles with soreness; violent cutting pain in rectum; aggravated by motion."
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                />
              </label>

              <div style={{ marginTop: "auto", paddingTop: "20px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="rx-btn rx-btn-ghost" onClick={() => setIsFormModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="rx-btn rx-btn-primary">
                  {formState.id ? "Save Changes" : "Add Medicine"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* =====================  TABBED IMPORT DRAWER  ===================== */}
      {isImportModalOpen && (
        <div className="admin-drawer-overlay" role="dialog" aria-modal="true" onClick={() => setIsImportModalOpen(false)}>
          <aside className="admin-drawer-panel" style={{ width: "min(740px, 100vw)" }} onClick={(e) => e.stopPropagation()}>
            <header className="drawer-header">
              <div className="drawer-title-wrap">
                <span className="drawer-icon-badge" style={{ background: "#ECFDF5", color: "#047857" }}>
                  <IconUpload size={22} />
                </span>
                <div>
                  <h3>Import from CSV</h3>
                  <p className="drawer-subtitle">Upload a .csv spreadsheet for medicines or categories.</p>
                </div>
              </div>
              <button type="button" className="btn-drawer-close" onClick={() => setIsImportModalOpen(false)} aria-label="Close">
                <IconCross />
              </button>
            </header>

            <div style={{ display: "flex", gap: "8px", padding: "12px 24px 0 24px", borderBottom: "1px solid #E2E8F0", background: "#FAFAFA" }}>
              <button
                type="button"
                onClick={() => setImportTab("medicines")}
                style={{ padding: "10px 16px", border: "none", background: "none", borderBottom: importTab === "medicines" ? "2.5px solid var(--primary)" : "2.5px solid transparent", color: importTab === "medicines" ? "var(--primary)" : "#64748B", fontWeight: importTab === "medicines" ? 700 : 500, fontSize: "13.5px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
              >
                <BottleIcon size={16} />
                <span>Import Medicines</span>
              </button>
              <button
                type="button"
                onClick={() => setImportTab("categories")}
                style={{ padding: "10px 16px", border: "none", background: "none", borderBottom: importTab === "categories" ? "2.5px solid #0060D0" : "2.5px solid transparent", color: importTab === "categories" ? "#0060D0" : "#64748B", fontWeight: importTab === "categories" ? 700 : 500, fontSize: "13.5px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
              >
                <TagIcon size={16} />
                <span>Import Categories</span>
              </button>
            </div>

            <div style={{ padding: "24px", display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflowY: "auto", gap: "18px" }}>
              {importTab === "medicines" && (
                <>
                  <div style={{ padding: "14px 18px", background: "#F8FAFC", borderRadius: "12px", border: "1px solid #E2E8F0", fontSize: "13px", color: "#475569", lineHeight: "1.5" }}>
                    <div style={{ fontWeight: 700, color: "var(--primary-dark)", marginBottom: "4px" }}>
                      Supported CSV Columns for Medicines:
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", margin: "6px 0" }}>
                      <code style={{ background: "#EEF2FF", padding: "2px 6px", borderRadius: "4px", color: "#0060D0" }}>Medicine Name *</code>
                      <code style={{ background: "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>Potency</code>
                      <code style={{ background: "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>Form</code>
                      <code style={{ background: "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>Category</code>
                      <code style={{ background: "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>Notes / Indications</code>
                    </div>
                    <div>Existing medicines with the same name will be updated. New remedies and categories will be created.</div>
                    <div style={{ marginTop: "10px" }}>
                      <button
                        type="button"
                        onClick={handleDownloadMedicineTemplate}
                        style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        <DownloadIcon size={13} />
                        <span>Download Sample Medicines CSV Template (.csv)</span>
                      </button>
                    </div>
                  </div>

                  <div
                    style={{ border: "2px dashed #CBD5E1", borderRadius: "14px", padding: "28px 20px", textAlign: "center", background: "#F8FAFC", cursor: "pointer" }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input ref={fileInputRef} type="file" accept=".csv" onChange={handleMedicineFileChange} style={{ display: "none" }} />
                    <div style={{ width: "46px", height: "46px", borderRadius: "12px", background: "#E3F3FF", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px auto" }}>
                      <IconUpload size={22} />
                    </div>
                    <h4 style={{ margin: "0 0 5px 0", fontSize: "15px", color: "var(--ink)" }}>
                      {importFileName ? importFileName : "Click to Browse or Drop Medicines File"}
                    </h4>
                    <p style={{ margin: 0, fontSize: "12.5px", color: "#64748B" }}>Supports CSV spreadsheets</p>
                  </div>

                  {importRows.length > 0 && (
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary-dark)" }}>
                          Preview: {importRows.length} Remedies Detected
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setImportRows([]);
                            setImportFileName("");
                            if (fileInputRef.current) fileInputRef.current.value = "";
                          }}
                          style={{ background: "none", border: "none", color: "var(--error)", fontSize: "12px", cursor: "pointer", fontWeight: 600 }}
                        >
                          Clear File
                        </button>
                      </div>
                      <div style={{ maxHeight: "240px", overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: "10px" }}>
                        <table className="admin-table" style={{ fontSize: "12.5px" }}>
                          <thead>
                            <tr><th>Name</th><th>Form</th><th>Potency</th><th>Category</th></tr>
                          </thead>
                          <tbody>
                            {importRows.slice(0, 15).map((row, idx) => (
                              <tr key={idx}>
                                <td><strong>{row.name}</strong></td>
                                <td>{row.form || "Dilution"}</td>
                                <td>{row.potency || "—"}</td>
                                <td>{row.category || "General"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {importRows.length > 15 && (
                        <p style={{ fontSize: "12px", color: "#64748B", marginTop: "6px" }}>
                          Showing first 15 of {importRows.length} items. All {importRows.length} will be imported.
                        </p>
                      )}
                    </div>
                  )}

                  <div style={{ marginTop: "auto", paddingTop: "16px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                    <button type="button" className="rx-btn rx-btn-ghost" onClick={() => setIsImportModalOpen(false)}>Cancel</button>
                    <button type="button" className="rx-btn rx-btn-primary" disabled={importRows.length === 0} onClick={handleCommitMedicineImport}>
                      {`Import ${importRows.length} Remedies`}
                    </button>
                  </div>
                </>
              )}

              {importTab === "categories" && (
                <>
                  <div style={{ padding: "14px 18px", background: "#E3F3FF", borderRadius: "12px", border: "1px solid #D6E5F0", fontSize: "13px", color: "#0B1F3A", lineHeight: "1.5" }}>
                    <div style={{ fontWeight: 700, color: "#0060D0", marginBottom: "4px" }}>
                      Supported CSV Columns for Categories:
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", margin: "6px 0" }}>
                      <code style={{ background: "#E3F3FF", padding: "2px 6px", borderRadius: "4px", color: "#0060D0" }}>Category Name *</code>
                      <code style={{ background: "#FFFFFF", padding: "2px 6px", borderRadius: "4px", border: "1px solid #D6E5F0" }}>Description / Key Focus</code>
                    </div>
                    <div>Upload clinical groups like &quot;Piles &amp; Haemorrhoids&quot;, &quot;Fissure &amp; Fistula&quot;, &quot;Constipation&quot;, etc.</div>
                    <div style={{ marginTop: "10px" }}>
                      <button
                        type="button"
                        onClick={handleDownloadCategoryTemplate}
                        style={{ background: "none", border: "none", color: "#0060D0", fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        <DownloadIcon size={13} />
                        <span>Download Sample Categories CSV Template (.csv)</span>
                      </button>
                    </div>
                  </div>

                  <div
                    style={{ border: "2px dashed #CBD5E1", borderRadius: "14px", padding: "28px 20px", textAlign: "center", background: "#F8FAFC", cursor: "pointer" }}
                    onClick={() => categoryFileInputRef.current?.click()}
                  >
                    <input ref={categoryFileInputRef} type="file" accept=".csv" onChange={handleCategoryFileChange} style={{ display: "none" }} />
                    <div style={{ width: "46px", height: "46px", borderRadius: "12px", background: "#E3F3FF", color: "#0060D0", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px auto" }}>
                      <TagIcon size={22} />
                    </div>
                    <h4 style={{ margin: "0 0 5px 0", fontSize: "15px", color: "var(--ink)" }}>
                      {importCategoryFileName ? importCategoryFileName : "Click to Browse or Drop Categories File"}
                    </h4>
                    <p style={{ margin: 0, fontSize: "12.5px", color: "#64748B" }}>Supports CSV spreadsheets</p>
                  </div>

                  {importCategoryRows.length > 0 && (
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 700, color: "#0060D0" }}>
                          Preview: {importCategoryRows.length} Categories Detected
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setImportCategoryRows([]);
                            setImportCategoryFileName("");
                            if (categoryFileInputRef.current) categoryFileInputRef.current.value = "";
                          }}
                          style={{ background: "none", border: "none", color: "var(--error)", fontSize: "12px", cursor: "pointer", fontWeight: 600 }}
                        >
                          Clear File
                        </button>
                      </div>
                      <div style={{ maxHeight: "240px", overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: "10px" }}>
                        <table className="admin-table" style={{ fontSize: "12.5px" }}>
                          <thead>
                            <tr><th>Category Name</th><th>Description / Focus</th></tr>
                          </thead>
                          <tbody>
                            {importCategoryRows.slice(0, 15).map((row, idx) => (
                              <tr key={idx}>
                                <td><strong>{row.name}</strong></td>
                                <td>{row.description || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {importCategoryRows.length > 15 && (
                        <p style={{ fontSize: "12px", color: "#64748B", marginTop: "6px" }}>
                          Showing first 15 of {importCategoryRows.length} categories. All {importCategoryRows.length} will be imported.
                        </p>
                      )}
                    </div>
                  )}

                  <div style={{ marginTop: "auto", paddingTop: "16px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                    <button type="button" className="rx-btn rx-btn-ghost" onClick={() => setIsImportModalOpen(false)}>Cancel</button>
                    <button
                      type="button"
                      className="rx-btn rx-btn-primary"
                      disabled={importCategoryRows.length === 0}
                      onClick={handleCommitCategoryImport}
                      style={{ background: "#0060D0", borderColor: "#0060D0" }}
                    >
                      {`Import ${importCategoryRows.length} Categories`}
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="clinic-toast-container" role="status" aria-live="polite">
          <div className={`clinic-toast-card ${toastKind === "error" ? "toast-error" : "toast-success"}`}>
            <span className="toast-icon-wrap">
              {toastKind === "error" ? <IconCross size={16} /> : <IconCheck size={16} />}
            </span>
            <div className="toast-content">
              <span className="toast-title">{toastKind === "error" ? "Check this" : "Done"}</span>
              <p className="toast-message">{toastMessage}</p>
            </div>
            <button type="button" className="toast-close-btn" aria-label="Dismiss" onClick={() => setToastMessage("")}>
              <IconCross size={14} />
            </button>
            <span className="toast-progress-bar" style={{ animationDuration: `${TOAST_MS}ms` }} />
          </div>
        </div>
      )}
    </div>
  );
}