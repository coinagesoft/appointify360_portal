"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import "./PortalHeader.css";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/solutions", label: "Solutions" },
  { href: "/clients", label: "Our clients" },
  { href: "/integrations", label: "Integrations" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

function LogoMark() {
  return (
    <span className="a360-mark" aria-hidden="true">
      <img src="/logoAppointify.png" alt="" />
    </span>
  );
}

export default function PortalHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <header className={`a360-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="a360-bar">
        <Link href="/" className="a360-brand" aria-label="Appointify360 home" onClick={close}>
          <LogoMark />
          <span className="a360-name">
            <strong>Appointify<em>360</em></strong>
            <small>Clinic management</small>
          </span>
        </Link>

        <button
          className="a360-toggle"
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen(!open)}
        >
          <span /><span />
        </button>

        <nav id="main-nav" className={`a360-nav ${open ? "is-open" : ""}`} aria-label="Primary navigation">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={pathname === l.href ? "page" : undefined} onClick={close}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="a360-actions">
            <Link href="/login" className="a360-login" onClick={close}>Log in</Link>
            <Link href="/demo" className="a360-cta" onClick={close}>Book a demo</Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
