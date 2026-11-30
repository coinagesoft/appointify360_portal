"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

function LogoMark() {
  return (
    <span className="brand-logo-icon" aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
        <path d="M12 2v20M2 12h20" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="12" cy="12" r="9" stroke="var(--primary)" strokeWidth="1.5" opacity=".25" />
      </svg>
    </span>
  );
}

export default function PortalHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
      <div className="container header-inner">
        <Link href="/" className="brand-meditro" aria-label="Appointify home" onClick={() => setOpen(false)}>
          <LogoMark />
          <span className="brand-text-wrap"><strong>Appointify</strong><small>Clinic management</small></span>
        </Link>

        <button
          className="menu-toggle"
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span /><span /><span />
        </button>

        <nav id="main-nav" className={`main-nav ${open ? "open" : ""}`} aria-label="Primary navigation">
          <ul>
            <li><Link href="/" onClick={() => setOpen(false)}>Plans</Link></li>
            <li><Link href="/login" onClick={() => setOpen(false)}>Login</Link></li>
          </ul>
          <div className="header-actions-group">
            <Link href="/register" className="btn-meditro-nav" onClick={() => setOpen(false)}>
              <span>Request a plan</span>
              <span className="btn-arrow-box" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
              </span>
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
