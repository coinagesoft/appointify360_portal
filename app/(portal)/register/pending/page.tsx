"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlanName } from "@/fixtures/plans";

type Status = "pending" | "approved" | "rejected";

export default function PendingPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("pending");
  const [registration, setRegistration] = useState({ clinic: "Kolhe Clinic", plan: "Solo" as PlanName, subdomain: "drkolhe" });

  useEffect(() => {
    const saved = localStorage.getItem("appointify_registration");
    if (saved) setRegistration(JSON.parse(saved));
  }, []);

  function approve() {
    setStatus("approved");
    localStorage.setItem("appointify_approved", "true");
  }

  return (
    <div className="auth-layout">
      <div className="container auth-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/logoAppointify.png" alt="Appointify" /></span>Appointify</Link></div>
      <main className="pending-shell">
        <div className="approval-strip" aria-label="Approval progress">
          {["Submitted", "Verified", "Awaiting approval", "Active"].map((label, index) => (
            <div className={`approval-step ${status === "approved" ? "done" : index < 2 ? "done" : index === 2 ? "current" : ""}`} key={label}>
              <span className="approval-dot">{status === "approved" || index < 2 ? "✓" : index + 1}</span>{label}
            </div>
          ))}
        </div>

        {status === "rejected" ? (
          <section className="status-card rejected">
            <div className="status-icon" style={{ background: "#fff1f4", color: "var(--error)" }}>!</div>
            <h1>Request needs attention</h1>
            <p>Your request was rejected because the clinic name and subdomain could not be verified.</p>
            <a className="btn btn-ghost" href="mailto:hello@appointify.com">Contact support</a>
          </section>
        ) : (
          <section className="status-card">
            <div className="status-icon">{status === "approved" ? "✓" : "⌛"}</div>
            <h1>{status === "approved" ? "Your clinic is active" : "Your request is pending"}</h1>
            <p>{status === "approved" ? "Your plan has been approved. You can now open the dashboard." : "We have received your details. We will email you when your clinic is approved."}</p>
            <div className="clinic-details">
              <div className="clinic-detail"><small>Clinic</small><strong>{registration.clinic}</strong></div>
              <div className="clinic-detail"><small>Plan</small><strong>{registration.plan}</strong></div>
              <div className="clinic-detail" style={{ gridColumn: "1/-1" }}><small>Subdomain</small><strong>{registration.subdomain}.appointify.com</strong></div>
            </div>
            {status === "approved" ? (
              <button className="btn btn-primary" type="button" onClick={() => router.push("/admin")}>Go to dashboard</button>
            ) : (
              <div className="state-switcher">
                <button className="dev-button" type="button" onClick={approve}>Dev: Simulate approval</button>
                <button className="dev-button" type="button" onClick={() => setStatus("rejected")}>Dev: Reject</button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
