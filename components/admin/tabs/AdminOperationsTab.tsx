"use client";

import React, { useEffect, useMemo, useState } from "react";

type StaffMember = {
  id: string; name: string; jobTitle: string; department: string; phone: string; email: string;
  employmentType: string; startDate: string; monthlySalary: number; status: "Active" | "On leave" | "Inactive"; notes: string;
};
type Expense = {
  id: string; date: string; category: string; description: string; vendor: string; amount: number;
  paymentMethod: string; paymentStatus: "Paid" | "Pending"; receiptReference: string; notes: string; createdBy: string;
};
type Kind = "staff" | "expenses";

const EXPENSE_CATEGORIES = ["Salaries & professional fees", "Rent & utilities", "Medical supplies", "Pharmacy & consumables", "Lab & pathology", "Equipment & maintenance", "Cleaning & biomedical waste", "Software & communications", "Travel & transport", "Marketing", "Other"];
const STAFF_DEPARTMENTS = ["Clinical", "Nursing", "Reception", "Pharmacy", "Laboratory", "Administration", "Housekeeping", "Other"];
const currency = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(amount) ? amount : 0);
const monthKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date());

export default function AdminOperationsTab({ kind }: { kind: Kind }) {
  const staffMode = kind === "staff";
  const endpoint = staffMode ? "/api/admin/staff" : "/api/admin/expenses";
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load clinic records.");
      if (staffMode) setStaff(result.staff || []);
      else setExpenses(result.expenses || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load clinic records.");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); /* endpoint and mode stay fixed for this page instance */ }, []);

  const filteredStaff = useMemo(() => staff.filter((member) => {
    const query = search.trim().toLowerCase();
    const matches = !query || [member.name, member.jobTitle, member.department, member.phone, member.email].some((value) => value.toLowerCase().includes(query));
    return matches && (statusFilter === "all" || member.status === statusFilter);
  }), [staff, search, statusFilter]);
  const filteredExpenses = useMemo(() => expenses.filter((expense) => {
    const query = search.trim().toLowerCase();
    const matches = !query || [expense.description, expense.category, expense.vendor, expense.receiptReference].some((value) => value.toLowerCase().includes(query));
    return matches && (statusFilter === "all" || expense.paymentStatus === statusFilter);
  }), [expenses, search, statusFilter]);
  const currentMonthExpenses = expenses.filter((expense) => expense.date.startsWith(monthKey));
  const expenseMonthTotal = currentMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const expensePending = expenses.filter((expense) => expense.paymentStatus === "Pending").reduce((sum, expense) => sum + expense.amount, 0);
  const activeStaff = staff.filter((member) => member.status === "Active");
  const monthlyPayroll = activeStaff.reduce((sum, member) => sum + member.monthlySalary, 0);
  const departments = new Set(activeStaff.map((member) => member.department).filter(Boolean)).size;

  function openNew() {
    setEditingId("");
    setForm(staffMode
      ? { name: "", jobTitle: "", department: "Clinical", phone: "", email: "", employmentType: "Full-time", startDate: "", monthlySalary: "", status: "Active", notes: "" }
      : { date: new Date().toLocaleDateString("en-CA"), category: "Medical supplies", description: "", vendor: "", amount: "", paymentMethod: "Bank transfer", paymentStatus: "Paid", receiptReference: "", notes: "" });
    setEditorOpen(true);
  }
  function openEdit(record: StaffMember | Expense) {
    setEditingId(record.id);
    const values = Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value == null ? "" : String(value)]));
    setForm(values);
    setEditorOpen(true);
  }
  function updateField(key: string, value: string) { setForm((current) => ({ ...current, [key]: value })); }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requiredFields = staffMode ? ["name", "jobTitle"] : ["date", "category", "description", "amount"];
    if (requiredFields.some((key) => !String(form[key] || "").trim())) {
      setError("Complete all required fields before saving.");
      return;
    }
    const amountValue = Number(staffMode ? form.monthlySalary || 0 : form.amount);
    if (!Number.isFinite(amountValue) || amountValue < 0 || amountValue > 999999999 || (!staffMode && amountValue === 0) || Math.round(amountValue * 100) / 100 !== amountValue) {
      setError(staffMode ? "Enter a valid monthly salary with up to two decimal places." : "Enter an expense amount greater than zero with up to two decimal places.");
      return;
    }
    setSaving(true); setError("");
    try {
      const body: Record<string, unknown> = { ...form };
      if (editingId) body.id = editingId;
      if (staffMode) body.monthlySalary = Number(form.monthlySalary || 0);
      else body.amount = Number(form.amount || 0);
      const response = await fetch(endpoint, { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this record.");
      setEditorOpen(false);
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save this record."); }
    finally { setSaving(false); }
  }

  async function deleteExpense(expense: Expense) {
    if (!window.confirm(`Delete “${expense.description}” from the expense ledger?`)) return;
    setError("");
    try {
      const response = await fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: expense.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete expense.");
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete expense."); }
  }

  async function deleteStaffMember(member: StaffMember) {
    if (!window.confirm(`Delete ${member.name} from the staff directory? This cannot be undone.`)) return;
    setError("");
    try {
      const response = await fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: member.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete staff member.");
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete staff member."); }
  }

  return (
    <section className="ops-page">
      <header className="ops-heading">
        <div><span className="ops-eyebrow">CLINIC OPERATIONS</span><h1>{staffMode ? "Staff management" : "Expense management"}</h1><p>{staffMode ? "Keep your clinic team, departments, and employment details organized." : "Track operating costs, supplier payments, and clinic spending in one ledger."}</p></div>
        <div className="ops-heading-actions">{staffMode && <a className="ops-secondary" href="/admin/users">Portal access requests</a>}<button className="ops-primary" onClick={openNew}>{staffMode ? "+ Add staff member" : "+ Record expense"}</button></div>
      </header>

      <div className="ops-metrics">
        {staffMode ? <>
          <article><span>Active staff</span><strong>{activeStaff.length}</strong><small>{staff.length - activeStaff.length} inactive or on leave</small></article>
          <article><span>Departments covered</span><strong>{departments}</strong><small>Across active clinic staff</small></article>
          <article><span>Monthly payroll estimate</span><strong>{currency(monthlyPayroll)}</strong><small>Active staff only · confidential</small></article>
        </> : <>
          <article><span>Recorded this month</span><strong>{currency(expenseMonthTotal)}</strong><small>{currentMonthExpenses.length} expense records</small></article>
          <article><span>Pending payments</span><strong>{currency(expensePending)}</strong><small>{expenses.filter((expense) => expense.paymentStatus === "Pending").length} awaiting payment</small></article>
          <article><span>Total records</span><strong>{expenses.length}</strong><small>Clinic operating ledger</small></article>
        </>}
      </div>

      <div className="ops-toolbar"><label className="ops-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={staffMode ? "Search name, role, department, contact" : "Search description, category, vendor, receipt"} /></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All {staffMode ? "staff" : "payment statuses"}</option>{staffMode ? <><option>Active</option><option>On leave</option><option>Inactive</option></> : <><option>Paid</option><option>Pending</option></>}</select><button className="ops-secondary" onClick={() => void load()}>Refresh</button></div>

      {error && <div className="ops-error" role="alert">{error}</div>}
      <div className="ops-table-wrap">
        {loading ? <div className="ops-empty">Loading clinic records…</div> : staffMode ? (
          filteredStaff.length ? <table className="ops-table"><thead><tr><th>Team member</th><th>Department</th><th>Contact</th><th>Employment</th><th>Monthly salary</th><th>Status</th><th /></tr></thead><tbody>{filteredStaff.map((member) => <tr key={member.id}><td><strong>{member.name}</strong><small>{member.jobTitle}{member.startDate ? ` · Joined ${member.startDate}` : ""}</small></td><td>{member.department || "—"}</td><td>{member.phone || "—"}<small>{member.email}</small></td><td>{member.employmentType}</td><td>{currency(member.monthlySalary)}</td><td><span className={`ops-status ${member.status === "Active" ? "is-active" : ""}`}>{member.status}</span></td><td className="ops-actions"><button className="ops-row-action" onClick={() => openEdit(member)}>Edit</button><button className="ops-delete" onClick={() => void deleteStaffMember(member)} aria-label={`Delete ${member.name}`}>Delete</button></td></tr>)}</tbody></table> : <div className="ops-empty"><strong>No staff records found</strong><span>Add clinic employees and contractors to start building the directory.</span></div>
        ) : filteredExpenses.length ? (
          <table className="ops-table"><thead><tr><th>Date & expense</th><th>Category</th><th>Vendor</th><th>Payment</th><th>Amount</th><th>Status</th><th /></tr></thead><tbody>{filteredExpenses.map((expense) => <tr key={expense.id}><td><strong>{expense.description}</strong><small>{expense.date}{expense.receiptReference ? ` · Receipt ${expense.receiptReference}` : ""}</small></td><td>{expense.category}</td><td>{expense.vendor || "—"}</td><td>{expense.paymentMethod}</td><td><strong>{currency(expense.amount)}</strong></td><td><span className={`ops-status ${expense.paymentStatus === "Paid" ? "is-active" : "is-pending"}`}>{expense.paymentStatus}</span></td><td className="ops-actions"><button className="ops-row-action" onClick={() => openEdit(expense)}>Edit</button><button className="ops-delete" onClick={() => void deleteExpense(expense)} aria-label={`Delete ${expense.description}`}>Delete</button></td></tr>)}</tbody></table>
        ) : <div className="ops-empty"><strong>No expenses found</strong><span>Record rent, utilities, supplies, payroll, equipment, and other clinic costs.</span></div>}
      </div>
      {staffMode && <p className="ops-privacy">Staff records are private to this clinic. Salary figures are visible only to clinic administrators.</p>}

      {editorOpen && <div className="ops-modal-backdrop" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) setEditorOpen(false); }}><section className="ops-modal" role="dialog" aria-modal="true" aria-labelledby="ops-editor-title" aria-busy={saving}><header><div><span className="ops-eyebrow">{staffMode ? "TEAM DIRECTORY" : "OPERATING LEDGER"}</span><h2 id="ops-editor-title">{editingId ? "Edit record" : staffMode ? "Add staff member" : "Record an expense"}</h2></div><button type="button" className="ops-close" onClick={() => setEditorOpen(false)} disabled={saving} aria-label="Close">×</button></header>
        <form onSubmit={(event) => void save(event)}>
          {staffMode ? <div className="ops-form-grid">
            <label className="ops-field"><span>Full name *</span><input required maxLength={180} value={form.name || ""} onChange={(event) => updateField("name", event.target.value)} /></label>
            <label className="ops-field"><span>Job title *</span><input required maxLength={120} placeholder="e.g. Staff Nurse, Receptionist" value={form.jobTitle || ""} onChange={(event) => updateField("jobTitle", event.target.value)} /></label>
            <label className="ops-field"><span>Department</span><select value={form.department || "Clinical"} onChange={(event) => updateField("department", event.target.value)}>{STAFF_DEPARTMENTS.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="ops-field"><span>Employment type</span><select value={form.employmentType || "Full-time"} onChange={(event) => updateField("employmentType", event.target.value)}>{["Full-time", "Part-time", "Contract", "Locum"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="ops-field"><span>Phone</span><input maxLength={32} value={form.phone || ""} onChange={(event) => updateField("phone", event.target.value)} /></label>
            <label className="ops-field"><span>Email</span><input type="email" maxLength={255} value={form.email || ""} onChange={(event) => updateField("email", event.target.value)} /></label>
            <label className="ops-field"><span>Start date</span><input type="date" value={form.startDate || ""} onChange={(event) => updateField("startDate", event.target.value)} /></label>
            <label className="ops-field"><span>Monthly salary (₹)</span><input type="number" min="0" max="999999999" step="0.01" value={form.monthlySalary || ""} onChange={(event) => updateField("monthlySalary", event.target.value)} /></label>
            <label className="ops-field"><span>Employment status</span><select value={form.status || "Active"} onChange={(event) => updateField("status", event.target.value)}>{["Active", "On leave", "Inactive"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="ops-field ops-field-wide"><span>Notes</span><textarea rows={3} maxLength={4000} value={form.notes || ""} onChange={(event) => updateField("notes", event.target.value)} placeholder="Optional internal notes" /></label>
          </div> : <div className="ops-form-grid">
            <label className="ops-field"><span>Expense date *</span><input required type="date" value={form.date || ""} onChange={(event) => updateField("date", event.target.value)} /></label>
            <label className="ops-field"><span>Category *</span><select required value={form.category || "Medical supplies"} onChange={(event) => updateField("category", event.target.value)}>{EXPENSE_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="ops-field ops-field-wide"><span>Description *</span><input required maxLength={255} placeholder="e.g. Examination gloves and masks" value={form.description || ""} onChange={(event) => updateField("description", event.target.value)} /></label>
            <label className="ops-field"><span>Amount (₹) *</span><input required type="number" min="0.01" max="999999999" step="0.01" value={form.amount || ""} onChange={(event) => updateField("amount", event.target.value)} /></label>
            <label className="ops-field"><span>Vendor / payee</span><input maxLength={180} value={form.vendor || ""} onChange={(event) => updateField("vendor", event.target.value)} /></label>
            <label className="ops-field"><span>Payment method</span><select value={form.paymentMethod || "Bank transfer"} onChange={(event) => updateField("paymentMethod", event.target.value)}>{["Bank transfer", "Cash", "Card", "UPI", "Cheque", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="ops-field"><span>Payment status</span><select value={form.paymentStatus || "Paid"} onChange={(event) => updateField("paymentStatus", event.target.value)}><option>Paid</option><option>Pending</option></select></label>
            <label className="ops-field"><span>Receipt / invoice number</span><input maxLength={120} value={form.receiptReference || ""} onChange={(event) => updateField("receiptReference", event.target.value)} /></label>
            <label className="ops-field ops-field-wide"><span>Notes</span><textarea rows={3} maxLength={4000} value={form.notes || ""} onChange={(event) => updateField("notes", event.target.value)} placeholder="Optional notes for the accounts record" /></label>
          </div>}
          {error && <p className="ops-error" role="alert">{error}</p>}
          <footer><button type="button" className="ops-secondary" onClick={() => setEditorOpen(false)} disabled={saving}>Cancel</button><button type="submit" className="ops-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : staffMode ? "Add staff member" : "Save expense"}</button></footer>
        </form>
      </section></div>}
    </section>
  );
}
