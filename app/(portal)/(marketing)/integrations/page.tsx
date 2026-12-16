import type { Metadata } from "next";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"Integrations",description:"Explore implemented communication, calendar, document and import integrations."};

export default function IntegrationsPage(){const items=[
["WhatsApp","Patient communication and prescription sharing are supported through configured WhatsApp providers. A clinic account may still need to be connected.","Requires connection"],
["Google Calendar","OAuth setup, calendar event creation and appointment event synchronisation are available after clinic credentials are configured.","Requires setup"],
["Google Meet","Google Meet links can be created and stored for configured online appointments.","Where configured"],
["Email","Nodemailer-based notification infrastructure for reminders and messages when SMTP details are supplied.","Requires SMTP"],
["PDF","Prescription PDFs generated with pdf-lib and configurable clinic letterhead.","Implemented"],
["Excel","Medicine and medicine-category data import through XLSX tooling.","Implemented"],
["Payments","Razorpay checkout support is present in the existing booking experience.","Where configured"],
];return <>
  <PageHero eyebrow="Integrations" title="Connect the tools your clinic already relies on." copy="Integration availability depends on clinic configuration and credentials."/>
  <section className="section"><div className="container grid-2">{items.map(([title,copy,status])=><article className="card" style={{padding:30}} key={title}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><h2 style={{fontSize:24}}>{title}</h2><span className="pill">{status}</span></div><p className="muted" style={{lineHeight:1.7}}>{copy}</p></article>)}</div></section>
</>}
