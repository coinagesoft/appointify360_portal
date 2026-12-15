"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [countdown, setCountdown] = useState(30);
  const [email, setEmail] = useState("doctor@clinic.com");
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const saved = localStorage.getItem("appointify_registration");
    if (saved) setEmail(JSON.parse(saved).email || "doctor@clinic.com");
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  function changeCode(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...code];
    next[index] = digit;
    setCode(next);
    if (digit && index < 5) refs.current[index + 1]?.focus();
  }

  function submit() {
    localStorage.setItem("appointify_verified", "true");
    router.push("/register/pending");
  }

  return (
    <div className="auth-layout">
      <div className="container auth-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/logoAppointify.png" alt="Appointify" /></span>Appointify</Link></div>
      <main className="auth-main">
        <section className="auth-card verify-card">
          <h1>Verify your email</h1>
          <p className="auth-subtitle">Enter the 6-digit code sent to<br /><strong>{email}</strong></p>
          <div className="code-row">
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(element) => { refs.current[index] = element; }}
                className="code-input"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                aria-label={`Digit ${index + 1}`}
                onChange={(event) => changeCode(index, event.target.value)}
                onKeyDown={(event) => { if (event.key === "Backspace" && !digit && index > 0) refs.current[index - 1]?.focus(); }}
              />
            ))}
          </div>
          <button className="btn btn-primary btn-block" type="button" onClick={submit}>Verify email</button>
          <div className="verify-meta">
            <button className={countdown > 0 ? "disabled-link" : "link"} type="button" style={{ border: 0, background: "transparent", padding: 0, cursor: countdown > 0 ? "default" : "pointer" }} onClick={() => { if (countdown === 0) setCountdown(30); }}>Resend code {countdown > 0 && `(${countdown}s)`}</button>
            <Link className="link" href="/register">Change email</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
