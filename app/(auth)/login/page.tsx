"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bricolage_Grotesque } from "next/font/google";

const font = Bricolage_Grotesque({ subsets: ["latin"] });

export default function LoginPage() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function validate(): string {
    const v = value.trim();
    if (!v) return "Enter your email address.";
    if (!/^\S+@\S+\.\S+$/.test(v)) return "Enter a valid email address.";
    if (!password) return "Enter your password.";
    return "";
  }

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value.trim(), password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error || "Unable to sign in. Please try again.");
        return;
      }
      router.replace("/admin");
    } catch {
      setError("Unable to reach the sign-in service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function forgotPassword() {
    setError("");
    setNotice("Contact your clinic administrator to reset your password.");
  }

  return (
    <div className={`page ${font.className}`}>
      <Link href="/" className="brand">
        <span className="mark">
          <img src="/logoAppointify.png" alt="Appointify logo" style={{ width: 22, height: 22, objectFit: "contain", display: "block" }} />
        </span>
        Appointify
      </Link>

      <main className="ticket">
        {/* stub */}
        <div className="stub" aria-hidden="true">
          <div>
            <p className="stub-label">Now seeing</p>
            <div className="digit-window">
              <div className="digit-roll">
                <span>13</span>
                <span>14</span>
              </div>
            </div>
          </div>
          <p className="stub-copy">Patients know their turn before they leave home.</p>
        </div>

        <div className="tear" aria-hidden="true" />

        {/* form */}
        <form className="body" onSubmit={login} noValidate>
          <h1>Welcome back</h1>
          <p className="subtitle">Sign in to manage your clinic.</p>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="alert alert-info" role="status">
              {notice}
            </div>
          )}

          <div className="field">
            <label htmlFor="login-value">Email address</label>
            <input
              id="login-value"
              className="input"
              type="email"
              autoComplete="username"
              inputMode="email"
              value={value}
              placeholder="doctor@clinic.com"
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div className="field">
            <div className="label-row">
              <label htmlFor="password">Password</label>
              <button type="button" className="text-btn" onClick={forgotPassword}>
                Forgot password?
              </button>
            </div>
            <div className="input-wrap">
              <input
                id="password"
                className="input has-icon"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                placeholder="Enter your password"
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="eye"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button className="submit" type="submit" disabled={loading}>
            {loading && <span className="spinner" aria-hidden="true" />}
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="foot">
            New to Appointify? <Link href="/register">Request a plan</Link>
          </p>
        </form>
      </main>

      <style jsx>{`
        .page {
          --ink: #0f2548;
          --muted: #566e8f;
          --line: #d4e6fb;
          --indigo: #0077ed;
          --indigo-deep: #092456;
          --orange: #0066e6;
          --orange-dark: #0050b8;
          --field: #f4f9ff;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 28px;
          padding: 32px 20px;
          background: var(--indigo-deep);
          color: var(--ink);
        }
        .page :global(.brand) {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-size: 21px;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #fff;
          text-decoration: none;
        }
        .mark {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: grid;
          place-items: center;
          font-size: 21px;
          font-weight: 700;
          line-height: 1;
          background: #fff;
          color: var(--indigo-deep);
        }

        /* ---------- ticket ---------- */
        .ticket {
          width: 100%;
          max-width: 460px;
          background: #fff;
          border-radius: 22px;
          overflow: hidden;
          box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 0.55);
        }
        .stub {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          padding: 24px 34px 22px;
          background: linear-gradient(135deg, #e8f5ff 0%, #dbeeff 100%);
        }
        .stub-label {
          margin: 0;
          font-size: 14px;
          font-weight: 600;
          color: #0052b4;
        }
        .digit-window {
          height: 72px;
          overflow: hidden;
        }
        .digit-roll {
          display: flex;
          flex-direction: column;
          animation: roll 0.8s cubic-bezier(0.7, 0, 0.2, 1) 0.5s both;
        }
        .digit-roll span {
          height: 72px;
          line-height: 72px;
          font-size: 72px;
          font-weight: 800;
          letter-spacing: -0.04em;
          color: var(--orange);
          font-variant-numeric: tabular-nums;
        }
        @keyframes roll {
          from {
            transform: translateY(0);
          }
          to {
            transform: translateY(-72px);
          }
        }
        .stub-copy {
          margin: 0 0 6px;
          max-width: 190px;
          font-size: 14px;
          line-height: 1.4;
          color: #16447a;
        }

        /* perforated tear line with side notches */
        .tear {
          position: relative;
          height: 0;
          border-top: 2px dashed #b6d8fa;
        }
        .tear::before,
        .tear::after {
          content: "";
          position: absolute;
          top: -13px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--indigo-deep);
        }
        .tear::before {
          left: -12px;
        }
        .tear::after {
          right: -12px;
        }

        .body {
          padding: 30px 34px 32px;
        }
        h1 {
          margin: 0 0 6px;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: -0.025em;
        }
        .subtitle {
          margin: 0 0 24px;
          color: var(--muted);
          font-size: 15px;
        }

        .segmented {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4px;
          padding: 4px;
          margin-bottom: 22px;
          background: var(--field);
          border: 1px solid var(--line);
          border-radius: 12px;
        }
        .segmented button {
          font: inherit;
          font-size: 14px;
          font-weight: 600;
          padding: 10px 0;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: var(--muted);
          cursor: pointer;
          transition: background 0.15s, color 0.15s;
        }
        .segmented button.active {
          background: var(--indigo);
          color: #fff;
        }
        .segmented button:focus-visible,
        .text-btn:focus-visible,
        .eye:focus-visible,
        .foot :global(a):focus-visible,
        .page :global(.brand):focus-visible {
          outline: 3px solid rgba(138, 132, 255, 0.7);
          outline-offset: 2px;
          border-radius: 6px;
        }

        .alert {
          font-size: 14px;
          line-height: 1.45;
          padding: 11px 14px;
          border-radius: 10px;
          margin-bottom: 18px;
        }
        .alert-error {
          background: #fdecec;
          color: #9b1c1c;
          border: 1px solid #f6c7c7;
        }
        .alert-info {
          background: #eaedfd;
          color: #2f3490;
          border: 1px solid #cdd2f7;
        }

        .field {
          margin-bottom: 18px;
        }
        .field label {
          display: block;
          margin-bottom: 7px;
          font-size: 14px;
          font-weight: 600;
        }
        .label-row {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
        }
        .text-btn {
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          color: var(--indigo);
          background: none;
          border: 0;
          padding: 0;
          cursor: pointer;
        }
        .text-btn:hover {
          text-decoration: underline;
        }

        .input {
          width: 100%;
          box-sizing: border-box;
          font: inherit;
          font-size: 15px;
          color: var(--ink);
          background: var(--field);
          border: 1.5px solid var(--line);
          border-radius: 12px;
          padding: 13px 15px;
          transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
        }
        .input::placeholder {
          color: #8b8fae;
        }
        .input:focus {
          outline: none;
          background: #fff;
          border-color: var(--indigo);
          box-shadow: 0 0 0 4px rgba(74, 67, 214, 0.15);
        }
        .input-wrap {
          position: relative;
        }
        .input.has-icon {
          padding-right: 48px;
        }
        .eye {
          position: absolute;
          top: 50%;
          right: 8px;
          transform: translateY(-50%);
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--muted);
          cursor: pointer;
        }
        .eye:hover {
          color: var(--ink);
        }
        .input-group {
          display: flex;
          align-items: stretch;
        }
        .input-group .input {
          border-top-right-radius: 0;
          border-bottom-right-radius: 0;
          border-right: 0;
        }
        .suffix {
          display: grid;
          place-items: center;
          padding: 0 14px;
          font-size: 14px;
          color: var(--muted);
          background: #e7e9f7;
          border: 1.5px solid var(--line);
          border-left: 0;
          border-radius: 0 12px 12px 0;
          white-space: nowrap;
        }

        .submit {
          width: 100%;
          margin-top: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font: inherit;
          font-size: 16px;
          font-weight: 700;
          color: #fff;
          background: var(--orange);
          border: 0;
          border-radius: 12px;
          padding: 15px 0;
          cursor: pointer;
          transition: background 0.15s;
        }
        .submit:hover:not(:disabled) {
          background: var(--orange-dark);
        }
        .submit:focus-visible {
          outline: 3px solid rgba(194, 80, 12, 0.4);
          outline-offset: 3px;
        }
        .submit:disabled {
          opacity: 0.75;
          cursor: not-allowed;
        }
        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.4);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        .foot {
          margin: 22px 0 0;
          text-align: center;
          font-size: 14px;
          color: var(--muted);
        }
        .foot :global(a) {
          color: var(--indigo);
          font-weight: 600;
          text-decoration: none;
        }
        .foot :global(a):hover {
          text-decoration: underline;
        }

        @media (prefers-reduced-motion: reduce) {
          .spinner {
            animation-duration: 2s;
          }
          .digit-roll {
            animation: none;
            transform: translateY(-72px);
          }
          .input,
          .segmented button,
          .submit {
            transition: none;
          }
        }

        @media (max-width: 520px) {
          .page {
            justify-content: flex-start;
            padding-top: 28px;
          }
          .stub,
          .body {
            padding-left: 22px;
            padding-right: 22px;
          }
          .stub-copy {
            display: none;
          }
          h1 {
            font-size: 25px;
          }
        }
      `}</style>
    </div>
  );
}
