"use client";

import { FormEvent, useState } from "react";

type Props = { mode?: "contact" | "demo" };

export default function LeadForm({ mode = "contact" }: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage("");
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, formType: mode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Submission failed.");
      setStatus("success");
      form.reset();
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Submission failed. Please try again.");
    }
  }

  return (
    <form className="form-card" onSubmit={submit}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="name">Full name *</label>
          <input id="name" name="name" required placeholder="Your name" />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number *</label>
          <input id="phone" name="phone" required type="tel" pattern="[0-9+() -]{7,20}" placeholder="+91 00000 00000" />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" placeholder="you@clinic.com" />
        </div>
        <div className="field">
          <label htmlFor="clinic">Clinic name</label>
          <input id="clinic" name="clinic" placeholder="Clinic name" />
        </div>
        {mode === "demo" && (
          <div className="field full">
            <label htmlFor="speciality">Clinic speciality</label>
            <select id="speciality" name="speciality" defaultValue="">
              <option value="" disabled>Select speciality</option>
              <option>General healthcare</option><option>Gastroenterology</option>
              <option>Ayurvedic clinic</option><option>Proctology</option>
              <option>Multi-speciality clinic</option><option>Other</option>
            </select>
          </div>
        )}
        <div className="field full">
          <label htmlFor="message">{mode === "demo" ? "What would you like to explore?" : "How can we help?"}</label>
          <textarea id="message" name="message" placeholder="Tell us about your clinic requirements" />
        </div>
      </div>
      <button className="btn btn-primary" type="submit" disabled={status === "loading"} style={{width:"100%"}}>
        {status === "loading" ? "Submitting..." : mode === "demo" ? "Request a Free Demo" : "Send Enquiry"}
      </button>
      {status === "success" && <p className="form-status" role="status">Thank you. Your request has been recorded successfully.</p>}
      {status === "error" && <p className="form-status" role="alert">{errorMessage}</p>}
    </form>
  );
}
