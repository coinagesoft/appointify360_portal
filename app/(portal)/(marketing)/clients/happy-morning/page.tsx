import type { Metadata } from "next";
import PageHero from "@/components/marketing/PageHero";
import ClientBrandPanel from "@/components/marketing/ClientBrandPanel";

export const metadata: Metadata = {title:"Happy Morning Piles Clinic Case Study",description:"A real Appointify360 implementation for Happy Morning Piles Clinic."};

export default function HappyMorningPage(){return <>
  <PageHero eyebrow="Client implementation" title="Happy Morning Piles Clinic" copy="A customised clinic website and management workflow for Dr. Mahesh Shete in Akurdi, PCMC, Pune."/>
  <section className="section"><div className="container grid-2" style={{alignItems:"center"}}>
    <div><span className="pill">Piles, fissure & fistula care</span><h2 className="section-title" style={{fontSize:44,marginTop:18}}>One system for patient journeys and clinic operations.</h2><p className="section-copy">The implementation combines a public clinic website with online appointment booking and the Appointify360 admin workflow.</p></div>
    <ClientBrandPanel clinic="happy-morning" className="case-study-brand-panel"/>
  </div></section>
  <section className="section section-soft"><div className="container grid-3">{["Clinic website","Online appointment booking","Doctor information","Treatment pages","Admin dashboard","Patient management","Prescription & medicine management","Revenue and payment management","WhatsApp and email communication"].map(x=><article className="card" style={{padding:24}} key={x}><span className="highlight-icon">✓</span><h3>{x}</h3></article>)}</div></section>
  <section className="section"><div className="container" style={{textAlign:"center"}}><a className="btn btn-primary" href="https://happy-morning-piles-clinic.vercel.app/" target="_blank" rel="noopener noreferrer">View Live Clinic Website →</a></div></section>
</>}
