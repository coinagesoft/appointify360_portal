import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"Clinic Management Features",description:"Explore verified clinic modules for appointments, patients, doctors, prescriptions, medicines, payments and reminders."};

const modules = [
  ["appointments","Appointment Management","Online booking, calendar scheduling, status management, rescheduling, cancellation and online or offline consultations."],
  ["patients","Patient Management","A central patient directory with contact details, appointment history, consultation records, search and follow-ups."],
  ["staff","Doctor & Staff Management","Multiple doctors, profiles, working schedules, assignments, availability, leaves and role-based access."],
  ["prescriptions","Digital Prescriptions","Create prescription records, generate PDFs with clinic letterhead and share through configured communication channels."],
  ["medicines","Medicine Management","Maintain medicine data and categories, search and filter entries, and import records from Excel."],
  ["payments","Payments & Revenue","Track payment status and methods, pending balances, collections and revenue summaries."],
  ["calendar","Google Calendar","Connect Google Calendar, create calendar events and synchronise appointments with configured Google Meet links."],
  ["reminders","Automated Reminders","Schedule reminder intervals and use email plus configured WhatsApp reminder infrastructure."],
  ["availability","Availability Management","Configure weekly schedules, slot duration, buffers, doctor schedules and unavailable slots."],
  ["analytics","Analytics & Dashboard","Review appointment, patient, revenue and payment overview from the clinic dashboard."],
];

export default function FeaturesPage() {
  return (
    <>
      <PageHero eyebrow="Platform features" title="Every essential clinic workflow in one place." copy="Use the modules you need in a flexible system designed around real clinic operations." />
      <section className="section"><div className="container"><div className="grid-3">
        {modules.map(([slug,title,copy])=><article className="card" style={{padding:"28px"}} key={slug}>
          <span className="pill">{title.split(" ")[0]}</span><h2 style={{fontSize:22,margin:"18px 0 10px"}}>{title}</h2><p className="muted" style={{lineHeight:1.65,minHeight:78}}>{copy}</p>
          <Link className="link-arrow" href={`/features/${slug}`}>Learn more →</Link>
        </article>)}
      </div></div></section>
    </>
  );
}
