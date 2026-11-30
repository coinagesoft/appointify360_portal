"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";

const font = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

type Mode = "email" | "subdomain";

const upcoming = [
  { n: "15", wait: "about 10 min" },
  { n: "16", wait: "about 20 min" },
  { n: "17", wait: "about 30 min" },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("email");
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setValue("");
    setError("");
    setNotice("");
  }

  function validate(): string {
    const v = value.trim();
    if (mode === "email") {
      if (!v) return "Enter your email address.";
      if (!/^\S+@\S+\.\S+$/.test(v)) return "Enter a valid email address.";
      if (!password) return "Enter your password.";
    } else {
      if (!v) return "Enter your clinic subdomain.";
      if (!/^[a-z0-9-]+$/i.test(v)) return "Use only letters, numbers and hyphens.";
    }
    return "";
  }

  function login(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      router.push("/app");
    }, 650);
  }

  function forgotPassword() {
    setError("");
    setNotice("A password reset link will be sent to your email.");
  }

  return (
    <div className={`page ${font.className}`}>
      <aside className="panel" aria-hidden="true">
        <Link href="/" className="brand brand-light" tabIndex={-1}>
          <span className="mark">+</span>
          Appointify
        </Link>

        <div className="panel-body">
          <div className="board">
            <p className="board-label">Now seeing token</p>
            <div className="digit-window">
              <div className="digit-roll">
                <span aria-hidden="true">13</span>
                <span>14</span>
              </div>
            </div>
            <div className="next">
              {upcoming.map((t) => (
                <div key={t.n} className="next-item">
                  <strong>{t.n}</strong>
                  <small>{t.wait}</small>
                </div>
              ))}
            </div>
          </div>

          <h2>Patients know their turn before they leave home.</h2>
          <p>Every booking gets a token and a live queue, sent by SMS and WhatsApp. Your waiting room stays calm.</p>
        </div>
      </aside>

      <main className="form-side">
        <Link href="/" className="brand brand-dark mobile-brand">
          <span className="mark">+</span>
          Appointify
        </Link>

        <form className="card" onSubmit={login} noValidate>
          <h1>Welcome back</h1>
          <p className="subtitle">Sign in to manage your clinic.</p>

          <div className="segmented" role="tablist" aria-label="Sign in method">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "email"}
              className={mode === "email" ? "active" : ""}
              onClick={() => switchMode("email")}
            >
              Email
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "subdomain"}
              className={mode === "subdomain" ? "active" : ""}
              onClick={() => switchMode("subdomain")}
            >
              Subdomain
            </button>
          </div>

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
            <label htmlFor="login-value">
              {mode === "email" ? "Email address" : "Clinic subdomain"}
            </label>
            {mode === "email" ? (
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
            ) : (
              <div className="input-group">
                <input
                  id="login-value"
                  className="input"
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={value}
                  placeholder="drkolhe"
                  onChange={(e) => setValue(e.target.value)}
                />
                <span className="suffix">.appointify.com</span>
              </div>
            )}
          </div>

          {mode === "email" && (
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
          )}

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
          --ink: #1b1f4b;
          --muted: #5f6488;
          --line: #dfe2f1;
          --indigo: #4a43d6;
          --indigo-deep: #262a78;
          --orange: #c2500c;
          --orange-dark: #a84408;
          --field: #f4f5fc;
          min-height: 100vh;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          background: #fff;
          color: var(--ink);
        }

        /* ---------- brand ---------- */
        .page :global(.brand) {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          font-size: 22px;
          font-weight: 800;
          letter-spacing: -0.01em;
          text-decoration: none;
        }
        .page :global(.brand-light) {
          color: #fff;
        }
        .page :global(.brand-dark) {
          color: var(--ink);
        }
        .mark {
          width: 38px;
          height: 38px;
          border-radius: 11px;
          display: grid;
          place-items: center;
          font-size: 22px;
          font-weight: 700;
          line-height: 1;
          color: #fff;
          background: var(--indigo);
        }
        .page :global(.brand-light) .mark {
          background: #fff;
          color: var(--indigo-deep);
        }

        /* ---------- left panel ---------- */
        .panel {
          background: var(--indigo-deep);
          color: #fff;
          padding: 40px 56px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .panel-body {
          max-width: 460px;
          padding-bottom: 48px;
        }
        .board {
          margin-bottom: 44px;
        }
        .panel .board-label {
          margin: 0 0 4px;
          font-size: 15px;
          font-weight: 600;
          color: #c9ccf2;
        }
        .digit-window {
          height: 150px;
          overflow: hidden;
        }
        .digit-roll {
          display: flex;
          flex-direction: column;
          animation: roll 0.8s cubic-bezier(0.7, 0, 0.2, 1) 0.6s both;
        }
        .digit-roll span {
          height: 150px;
          line-height: 150px;
          font-size: 150px;
          font-weight: 800;
          letter-spacing: -0.04em;
          color: #ffb784;
          font-variant-numeric: tabular-nums;
        }
        .next {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 24px;
          margin-top: 20px;
        }
        .next-item {
          display: flex;
          flex-direction: column;
        }
        .next-item strong {
          font-size: 34px;
          font-weight: 700;
          line-height: 1.1;
          letter-spacing: -0.02em;
          font-variant-numeric: tabular-nums;
        }
        .next-item small {
          margin-top: 2px;
          font-size: 13px;
          color: #aeb2e6;
        }
        .panel h2 {
          margin: 0 0 14px;
          font-size: 32px;
          line-height: 1.2;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #fff;
        }
        .panel p {
          margin: 0;
          font-size: 16px;
          line-height: 1.6;
          color: #c9ccf2;
        }
        @keyframes roll {
          from {
            transform: translateY(0);
          }
          to {
            transform: translateY(-150px);
          }
        }

        /* ---------- form side ---------- */
        .form-side {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px 24px;
        }
        .page :global(.mobile-brand) {
          display: none;
          margin-bottom: 28px;
        }
        .card {
          width: 100%;
          max-width: 420px;
        }
        h1 {
          color: var(--ink);
          margin: 0 0 6px;
          font-size: 32px;
          font-weight: 800;
          letter-spacing: -0.02em;
        }
        .subtitle {
          margin: 0 0 28px;
          color: var(--muted);
          font-size: 15px;
        }

        .segmented {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4px;
          padding: 4px;
          margin-bottom: 24px;
          background: var(--field);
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
          background: #fff;
          color: var(--indigo);
          box-shadow: 0 1px 3px rgba(27, 31, 75, 0.15);
        }
        .segmented button:focus-visible,
        .text-btn:focus-visible,
        .eye:focus-visible,
        .foot :global(a):focus-visible {
          outline: 3px solid rgba(74, 67, 214, 0.45);
          outline-offset: 2px;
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
          border-radius: 4px;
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
          background: #e9ebf8;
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
        @media (prefers-reduced-motion: reduce) {
          .spinner {
            animation-duration: 2s;
          }
          .digit-roll {
            animation: none;
            transform: translateY(-150px);
          }
          .input,
          .segmented button,
          .submit {
            transition: none;
          }
        }

        .foot {
          margin: 24px 0 0;
          text-align: center;
          font-size: 14px;
          color: var(--muted);
        }
        .foot :global(a) {
          color: var(--indigo);
          font-weight: 600;
          text-decoration: none;
          border-radius: 4px;
        }
        .foot :global(a):hover {
          text-decoration: underline;
        }

        /* ---------- responsive ---------- */
        @media (max-width: 900px) {
          .page {
            grid-template-columns: 1fr;
          }
          .panel {
            display: none;
          }
          .page :global(.mobile-brand) {
            display: inline-flex;
          }
          .form-side {
            justify-content: flex-start;
            padding-top: 48px;
          }
          h1 {
            font-size: 28px;
          }
        }
      `}</style>
    </div>
  );
}