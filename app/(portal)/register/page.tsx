"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  DEFAULT_DYNAMIC_PLANS,
  DynamicPlan,
  loadSuperAdminState,
  provisionSeparateClientDatabase,
  saveSuperAdminClients,
  setActiveTenantClient,
  ClientTenant,
} from "@/lib/super-admin-store";

const initialForm = {
  clinic: "",
  doctor: "",
  specialty: "",
  phone: "",
  email: "",
  city: "",
  subdomain: "",
  domain: "",
};

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [plans, setPlans] = useState<DynamicPlan[]>(DEFAULT_DYNAMIC_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(DEFAULT_DYNAMIC_PLANS[0].id);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const state = loadSuperAdminState();
    setPlans(state.plans);

    const params = new URLSearchParams(window.location.search);
    const planParam = params.get("plan");
    if (planParam) {
      const match = state.plans.find(
        (p) => p.id === planParam || p.name.toLowerCase() === planParam.toLowerCase()
      );
      if (match) setSelectedPlanId(match.id);
    } else if (state.plans[0]) {
      setSelectedPlanId(state.plans[0].id);
    }
  }, []);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  function validate() {
    const next: Record<string, string> = {};
    if (!form.clinic.trim()) next.clinic = "Clinic name is required";
    if (!form.doctor.trim()) next.doctor = "Doctor name is required";
    if (!form.specialty.trim()) next.specialty = "Specialty is required";
    if (!/^[6-9]\d{9}$/.test(form.phone)) next.phone = "Enter a valid 10-digit phone number";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Enter a valid email";
    if (!form.city.trim()) next.city = "City is required";
    if (!/^[A-Za-z0-9]+$/.test(form.subdomain)) next.subdomain = "Use letters and numbers only";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submitDetails() {
    if (!validate()) return;

    const state = loadSuperAdminState();
    const newId = `CLT-${Math.floor(104 + Math.random() * 890)}`;
    const provisionedDb = provisionSeparateClientDatabase(
      newId,
      form.subdomain,
      "MySQL 8.0 (Isolated Schema)"
    );

    const newClient: ClientTenant = {
      id: newId,
      clinicName: form.clinic.trim(),
      doctorName: form.doctor.trim(),
      specialty: form.specialty.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      subdomain: form.subdomain.trim().toLowerCase(),
      customDomain: form.domain.trim() || undefined,
      planId: selectedPlan.id,
      status: "Pending",
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      database: provisionedDb,
    };

    saveSuperAdminClients([newClient, ...state.clients]);
    setActiveTenantClient(newClient, state.plans);
    localStorage.setItem("appointify_registration", JSON.stringify({ ...form, plan: selectedPlan.name }));
    localStorage.setItem("appointify_plan", selectedPlan.name);
    localStorage.setItem("appointify_plan_id", selectedPlan.id);
    router.push("/register/verify");
  }

  const limits = selectedPlan?.limits || { doctors: "1", receptionists: "1", pharmacists: "1" };

  return (
    <div className="register-layout">
      <div className="register-topbar">
        <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true"><img src="/logoAppointify.png" alt="Appointify" /></span>Appointify</Link>
          <Link className="link" href="/">Back to plans</Link>
        </div>
      </div>

      <div className="register-shell">
        <section className="register-card">
          <div className="progress" aria-label="Registration progress">
            <div className={`progress-step ${step >= 1 ? "active" : ""}`}><span className="step-dot">1</span>Choose plan</div>
            <div className={`progress-step ${step >= 2 ? "active" : ""}`}><span className="step-dot">2</span>Clinic details</div>
          </div>

          {step === 1 ? (
            <>
              <h1 style={{ fontSize: 28 }}>Choose your plan</h1>
              <p className="auth-subtitle">You can change this before submitting.</p>
              <div className="plan-options">
                {plans.map((plan) => (
                  <label className={`plan-option ${selectedPlanId === plan.id ? "selected" : ""}`} key={plan.id}>
                    <input
                      type="radio"
                      name="plan"
                      checked={selectedPlanId === plan.id}
                      onChange={() => setSelectedPlanId(plan.id)}
                    />
                    {plan.name}
                  </label>
                ))}
              </div>
              <div className="form-actions" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-primary" type="button" onClick={() => setStep(2)}>Continue</button>
              </div>
            </>
          ) : (
            <>
              <h1 style={{ fontSize: 28 }}>Clinic details</h1>
              <p className="auth-subtitle">Tell us where your clinic will live on Appointify. A separate database is provisioned automatically.</p>
              <div className="form-grid">
                {([
                  ["clinic", "Clinic name", "Clinic name"],
                  ["doctor", "Doctor name", "Dr. Name"],
                  ["specialty", "Specialty", "Cardiology"],
                  ["phone", "Phone", "9876543210"],
                  ["email", "Email", "doctor@clinic.com"],
                  ["city", "City", "Pune"],
                  ["subdomain", "Preferred subdomain", "drkolhe"],
                  ["domain", "Own domain (optional)", "clinic.com"],
                ] as const).map(([field, label, placeholder]) => (
                  <div className="field" key={field}>
                    <label htmlFor={field}>{label}</label>
                    <input
                      id={field}
                      className={`input ${errors[field] ? "error" : ""}`}
                      value={form[field]}
                      placeholder={placeholder}
                      onChange={(event) => update(field, event.target.value)}
                    />
                    {errors[field] && <span className="field-error">{errors[field]}</span>}
                  </div>
                ))}
                <div className="address-preview">
                  Your address: <strong>{form.subdomain || "yourclinic"}.appointify.com</strong>
                </div>
              </div>
              <div className="form-actions">
                <button className="btn btn-ghost" type="button" onClick={() => setStep(1)}>Back</button>
                <button className="btn btn-primary" type="button" onClick={submitDetails}>Submit request</button>
              </div>
            </>
          )}
        </section>

        <aside className="summary-card">
          <h3>Plan summary</h3>
          <div className="summary-plan">
            <strong>{selectedPlan?.name}</strong>
            <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 3 }}>{selectedPlan?.summary}</div>
          </div>
          <div className="summary-limits">
            <div><span>Doctors</span><strong>{limits.doctors}</strong></div>
            <div><span>Receptionists</span><strong>{limits.receptionists}</strong></div>
            <div><span>Pharmacists</span><strong>{limits.pharmacists}</strong></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
