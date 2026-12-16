import type { Metadata } from "next";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"Clinic Solutions",description:"Appointify360 solutions for individual doctors, multi-doctor clinics and different medical specialties."};

export default function SolutionsPage(){return <>
  <PageHero eyebrow="Solutions" title="Flexible for your practice type." copy="Use one core clinic platform across individual practices, multi-doctor clinics and medical specialties."/>
  <section className="section"><div className="container grid-2">
    {[
      ["Individual doctors","Coordinate appointments, patient history, prescriptions and daily revenue for a single-practice workflow."],
      ["Multi-doctor clinics","Manage doctor profiles, assignments, working schedules, role access and separate availability."],
      ["Gastroenterology clinics","Support appointment scheduling, consultation records, medicines, follow-ups and procedure workflows."],
      ["Ayurvedic & proctology clinics","Use customised clinic branding, treatment scheduling, prescription PDFs and patient communication."],
      ["General healthcare clinics","Organise patient visits, reception operations, payments and follow-up records in a central system."],
      ["Clinic owners & administrators","Monitor appointments and payments, manage staff access and review operational dashboards."]
    ].map(([title,copy])=><article className="card" style={{padding:"34px"}} key={title}><span className="pill">Specialised workflow</span><h2 style={{fontSize:28}}>{title}</h2><p className="muted" style={{lineHeight:1.7}}>{copy}</p></article>)}
  </div></section>
</>}
