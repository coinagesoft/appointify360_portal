"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { plans, PlanName } from "@/fixtures/plans";

const comparisonRows = [
  ["Attending Specialists & Doctors", "1 Doctor", "Up to 5 Doctors", "Up to 15 Doctors"],
  ["Receptionist & Staff Logins", "1 Receptionist", "Up to 5 Staff", "Up to 10 Staff"],
  ["Appointments & Walk-in Queue", "Yes", "Yes", "Yes"],
  ["Patient Directory & Account Balances", "Yes", "Yes", "Yes"],
  ["Direct Payments & Receipt Invoicing", "Yes", "Yes", "Yes"],
  ["Consultation Timetable & Leave Blocks", "Yes", "Yes", "Yes"],
  ["Electronic Prescription (Rx) Letterhead", "Yes", "Yes", "Yes"],
  ["Basic Medicine Catalog", "Yes", "Yes", "Yes"],
  ["Multi-Doctor Assignment & Picker", "No", "Yes", "Yes"],
  ["Per-Doctor Consultation Schedules", "No", "Yes", "Yes"],
  ["Revenue Analytics & Financial Bar Charts", "No", "Yes", "Yes"],
  ["Pharmacy Inventory & Stock Reorder Alerts", "No", "Yes", "Yes"],
  ["Dedicated Pharmacist Role Access", "No", "Yes", "Yes"],
  ["WhatsApp & Automated Voice Reminders", "No", "Yes", "Yes"],
  ["Complete Clinical EMR & Vitals Tracking", "No", "No", "Yes"],
  ["Active Allergy Warnings & Medical History", "No", "No", "Yes"],
  ["Clinical Examination & Visit Notes", "No", "No", "Yes"],
  ["Online Google Meet Video Consultations", "No", "No", "Yes"],
  ["Pathology & Biopsy Lab Workflow", "No", "No", "Yes"],
];

export default function PlansPage() {
  const [activePlan, setActivePlan] = useState<string | null>(null);

  useEffect(() => {
    setActivePlan(localStorage.getItem("appointify_plan"));
  }, []);

  return (
    <>
      <section className="container plans-hero">
        <div className="eyebrow">Clinic Plans & Features</div>
        <h1>Choose the plan that fits your clinic</h1>
        <p>
          Compare features and unlock the clinical tools your medical team needs.
          From solo practices to multi-specialty centers with full EMR, Pathology, and Telehealth.
        </p>
      </section>

      <section className="container plans-grid" aria-label="Available plans">
        {plans.map((plan) => {
          const active = activePlan === plan.name;
          return (
            <article className={`plan-card ${plan.name === "Multi" ? "featured" : ""}`} key={plan.name}>
              {plan.name === "Multi" && <span className="recommended">Recommended</span>}
              <h2 className="plan-name">{plan.name} Plan</h2>
              <p className="plan-summary">{plan.summary}</p>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li className="plan-feature" key={feature}>
                    <span className="check">✓</span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              {active ? (
                <Link className="btn btn-ghost btn-block" href="/app">
                  Active in Portal (Open Portal)
                </Link>
              ) : (
                <Link className="btn btn-cta btn-block" href={`/register?plan=${plan.name}`}>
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
                  <th>Solo Plan</th>
                  <th>Multi Plan</th>
                  <th>Full Plan</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, index) => (
                      <td
                        className={index > 0 ? (cell === "Yes" ? "yes" : cell === "No" ? "no" : "") : ""}
                        key={`${row[0]}-${index}`}
                      >
                        {cell === "Yes" ? "✓" : cell === "No" ? "—" : cell}
                      </td>
                    ))}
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
