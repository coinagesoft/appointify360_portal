import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/marketing/PageHero";
import ClientBrandPanel from "@/components/marketing/ClientBrandPanel";

export const metadata: Metadata = {title:"Clinic Implementations",description:"Explore real Appointify360 clinic implementations for Happy Morning Piles Clinic and Gastroworld Clinic."};

export default function ClientsPage(){return <>
  <PageHero eyebrow="Our implementations" title="Two real clinics. One flexible platform." copy="Explore how the same core clinic management workflows have been adapted for different specialties and patient needs."/>
  <section className="section client-list-section"><div className="container">
    <article className="client-card card">
      <ClientBrandPanel clinic="happy-morning"/>
      <div className="client-content"><h3>Happy Morning Piles Clinic</h3><p>Dr. Mahesh Shete · Piles, fissure and fistula treatment · Akurdi, Pune</p><div className="tag-row"><span className="pill">Booking</span><span className="pill">Prescriptions</span><span className="pill">Revenue</span></div><Link className="btn btn-lavender" href="/clients/happy-morning">View Case Study</Link></div>
    </article>
    <article className="client-card reverse card">
      <ClientBrandPanel clinic="gastroworld"/>
      <div className="client-content"><h3>Gastroworld Clinic</h3><p>Dr. Manoj Kolhe · Gastroenterology, hepatology and therapeutic endoscopy · Akurdi, Pune</p><div className="tag-row"><span className="pill">Multi-doctor</span><span className="pill">Calendar</span><span className="pill">Reminders</span></div><Link className="btn btn-lavender" href="/clients/gastroworld">View Case Study</Link></div>
    </article>
  </div></section>
</>}
