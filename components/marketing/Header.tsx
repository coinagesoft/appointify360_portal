"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <Link className="brand" href="/" onClick={() => setOpen(false)}>
          <span className="brand-mark">
            <Image src="/logoAppointify.png" alt="" width={48} height={48} />
          </span>
          <span className="brand-copy">
            <strong>Appointify360</strong>
            <small>Clinic Management Software</small>
          </span>
        </Link>
        <nav className={`nav-links ${open ? "open" : ""}`} aria-label="Main navigation">
          <Link href="/" onClick={() => setOpen(false)}>Home</Link>
          <Link href="/features" onClick={() => setOpen(false)}>Features</Link>
          <Link href="/solutions" onClick={() => setOpen(false)}>Solutions</Link>
          <Link href="/clients" onClick={() => setOpen(false)}>Our Clients</Link>
          <Link href="/integrations" onClick={() => setOpen(false)}>Integrations</Link>
          <Link href="/faq" onClick={() => setOpen(false)}>FAQ</Link>
          <Link href="/pricing" onClick={() => setOpen(false)}>Pricing</Link>
          <Link href="/contact" onClick={() => setOpen(false)}>Contact</Link>
        </nav>
        <div className="nav-actions">
          <Link className="btn btn-lavender nav-demo" href="/demo" aria-label="Book a Demo">
            <span className="nav-demo-full">Book a Demo</span>
            <span className="nav-demo-short" aria-hidden="true">Demo</span>
            <span className="btn-arrow-box" aria-hidden="true">→</span>
          </Link>
          <button className="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "×" : "☰"}
          </button>
        </div>
      </div>
    </header>
  );
}
