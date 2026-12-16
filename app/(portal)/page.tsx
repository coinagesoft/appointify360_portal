import type { Metadata } from "next";
import Link from "next/link";
import DashboardPreview from "@/components/marketing/DashboardPreview";
import ClientBrandPanel from "@/components/marketing/ClientBrandPanel";
import FeaturePreview from "@/components/marketing/FeaturePreview";

export const metadata: Metadata = {
  title: "Appointify360 | Clinic Management Software",
  description: "Manage clinic appointments, patient records, doctors, prescriptions, payments and follow-ups in one connected platform.",
  openGraph: {
    title: "Appointify360 | Clinic Management Software",
    description: "A connected clinic management platform for appointments, patients, staff and daily operations.",
    type: "website",
  },
};

const features = [
  ["01","Appointment Management","Online booking, rescheduling, cancellation, status tracking and calendar views.","appointments"],
  ["02","Patient Management","Centralised patient records, visit history, search and follow-up tracking.","patients"],
  ["03","Doctor & Staff","Doctor profiles, availability, assignments and role-based admin access.","staff"],
  ["04","Digital Prescriptions","Create prescriptions, generate PDFs and share clinic records.","prescriptions"],
  ["05","Medicines","Searchable medicine database, categories and Excel import.","medicines"],
  ["06","Payments & Revenue","Track payment status, daily collection and revenue reports.","payments"],
] as const;

const clients = [
  { slug: "happy-morning", name: "Happy Morning Piles Clinic", meta: "Piles & Proctology · Akurdi, Pune" },
  { slug: "gastroworld", name: "Gastroworld Clinic", meta: "Gastroenterology · Akurdi, Pune" },
] as const;

export default function Home() {
  return (
    <div className="marketing-site">
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Clinic management, made clearer</span>
            <h1>Manage your clinic from <span>one dashboard.</span></h1>
            <p className="hero-copy">Keep appointments, patient records, doctor schedules, prescriptions and payments together in one clinic portal.</p>
            <div className="hero-actions">
              <Link className="btn btn-primary" href="/demo">Book a demo <span>→</span></Link>
              <Link className="btn btn-secondary" href="/features">Explore the portal</Link>
            </div>
            <div className="hero-proof"><span>Appointments &amp; queue</span><span>Patient records</span><span>Role-based access</span></div>
          </div>
          <DashboardPreview />
        </div>
      </section>

      <section className="highlights" aria-label="Core capabilities">
        <div className="container highlight-grid">
          {[["▦","Appointments"],["♙","Patient records"],["◆","Multiple doctors"],["✎","Prescriptions"],["₹","Payments"],["◷","Reminders"]].map(([icon,title])=>
            <div className="highlight-item" key={title}><span className="highlight-icon">{icon}</span>{title}</div>
          )}
        </div>
      </section>

      <section className="section features-section">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">One connected platform</span>
            <h2 className="section-title">Everything your clinic needs, organised by workflow.</h2>
            <p className="section-copy">Move from booking to consultation, prescription, payment and follow-up without disconnected tools or repeated data entry.</p>
          </div>
          {features.map(([number,title,description,slug])=>(
            <div className="feature-row" key={slug}>
              <div className="feature-content">
                <span className="pill">Module {number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="feature-list">
                  {slug==="appointments"&&<><span>Online booking</span><span>Calendar management</span><span>Status updates</span><span>Rescheduling</span></>}
                  {slug==="patients"&&<><span>Patient directory</span><span>Visit history</span><span>Search & filters</span><span>Follow-up tracking</span></>}
                  {slug==="staff"&&<><span>Multiple doctors</span><span>Doctor schedules</span><span>Staff roles</span><span>Appointment locations</span></>}
                  {slug==="prescriptions"&&<><span>Digital records</span><span>PDF generation</span><span>Clinic letterhead</span><span>WhatsApp & email</span></>}
                  {slug==="medicines"&&<><span>Medicine database</span><span>Categories</span><span>Search & filtering</span><span>Excel import</span></>}
                  {slug==="payments"&&<><span>Payment tracking</span><span>Revenue dashboard</span><span>Daily collection</span><span>Pending payments</span></>}
                </div>
                <Link className="link-arrow" href={`/features/${slug}`}>Explore {title} →</Link>
              </div>
              <FeaturePreview type={slug}/>
            </div>
          ))}
        </div>
      </section>

      <section className="clients-section" id="clients">
        <div className="container" aria-label="Clinics using Appointify360">
          <h2 className="clients-title">Trusted by clinics</h2>
          <div className="trusted-grid">
            {clients.map((c) => (
              <Link key={c.slug} href={`/clients/${c.slug}`} className="trusted-cell" aria-label={`${c.name} case study`}>
                <div className="trusted-logo">
                  <ClientBrandPanel clinic={c.slug} className="client-logo-only" />
                </div>
                <div className="trusted-meta">
                  <strong>{c.name}</strong>
                  <span>{c.meta}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}