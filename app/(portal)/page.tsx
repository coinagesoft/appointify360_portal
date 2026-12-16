"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_DYNAMIC_PLANS, DynamicPlan, EXISTING_FEATURES, FEATURE_BY_KEY } from "@/lib/super-admin-store";

export default function PlansPage() {
  const [plans, setPlans] = useState<DynamicPlan[]>(DEFAULT_DYNAMIC_PLANS);
  const [activePlan, setActivePlan] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/plans", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Plans unavailable")))
      .then((data) => {
        if (alive && Array.isArray(data.plans) && data.plans.length > 0) setPlans(data.plans);
      })
      .catch(() => {
        // Keep the built-in plans visible if the platform database is temporarily unavailable.
        if (alive) setPlans(DEFAULT_DYNAMIC_PLANS);
      });
    setActivePlan(localStorage.getItem("appointify_plan"));
    return () => { alive = false; };
  }, []);

  return (
    <>
      <section className="container plans-hero">
        <div className="eyebrow">Clinic Plans &amp; Features</div>
        <h1>Choose the plan that fits your clinic</h1>
        <p>
          Compare features and unlock the clinical tools your medical team needs.
          From solo practices to multi-specialty centers with full EMR, Pathology, and Telehealth.
        </p>
      </section>

      <section
        className="container plans-grid"
        aria-label="Available plans"
        style={
          plans.length !== 3
            ? { gridTemplateColumns: `repeat(${Math.min(plans.length, 4)}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {plans.map((plan) => {
          const active = activePlan === plan.name;
          return (
            <article className={`plan-card ${plan.recommended ? "featured" : ""}`} key={plan.id}>
              {plan.recommended && <span className="recommended">Recommended</span>}
              <h2 className="plan-name">{plan.name} Plan</h2>
              <p className="plan-summary">{plan.summary}</p>
              <ul className="plan-features">
                <li className="plan-feature">
                  <span className="check">✓</span>
                  <span>
                    {plan.limits.doctors} &bull; {plan.limits.receptionists}
                  </span>
                </li>
                {plan.features.slice(0, 7).map((fKey) => {
                  const def = FEATURE_BY_KEY[fKey];
                  if (!def) return null;
                  return (
                    <li className="plan-feature" key={fKey}>
                      <span className="check">✓</span>
                      <span>{def.label}</span>
                    </li>
                  );
                })}
                {plan.features.length > 7 && (
                  <li className="plan-feature" style={{ color: "var(--primary)", fontWeight: 700 }}>
                    <span className="check">+</span>
                    <span>+{plan.features.length - 7} more features in matrix below</span>
                  </li>
                )}
              </ul>
              {active ? (
                <Link className="btn btn-ghost btn-block" href="/admin">
                  Active in Portal (Open Portal)
                </Link>
              ) : (
                <Link className="btn btn-cta btn-block" href={`/register?plan=${encodeURIComponent(plan.name)}`}>
                  {activePlan ? "Switch to this plan" : "Select this plan"}
                </Link>
              )}
            </article>
          );
        })}
      </section>

      <section className="comparison-section">
        <div className="container">
          <h2>Compare capabilities across every plan</h2>
          <div className="table-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Platform Capability</th>
                  {plans.map((p) => (
                    <th key={p.id}>{p.name} Plan</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Attending Specialists &amp; Doctors</td>
                  {plans.map((p) => (
                    <td key={`${p.id}-doc`}>{p.limits.doctors}</td>
                  ))}
                </tr>
                <tr>
                  <td>Receptionist &amp; Staff Logins</td>
                  {plans.map((p) => (
                    <td key={`${p.id}-rec`}>{p.limits.receptionists}</td>
                  ))}
                </tr>
                <tr>
                  <td>Pharmacist Access</td>
                  {plans.map((p) => (
                    <td key={`${p.id}-pharm`}>{p.limits.pharmacists}</td>
                  ))}
                </tr>
                {EXISTING_FEATURES.map((ef) => (
                  <tr key={ef.key}>
                    <td>{ef.label}</td>
                    {plans.map((p) => {
                      const has = p.features.includes(ef.key);
                      return (
                        <td className={has ? "yes" : "no"} key={`${ef.key}-${p.id}`}>
                          {has ? "✓" : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
