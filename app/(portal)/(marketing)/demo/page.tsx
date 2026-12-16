import type { Metadata } from "next";
import LeadForm from "@/components/marketing/LeadForm";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"Book a Free Demo",description:"Request a personalised Appointify360 clinic management software demonstration."};

export default function DemoPage(){return <>
  <PageHero eyebrow="Product demo" title="See Appointify360 in action." copy="Request a walkthrough tailored to your clinic, speciality, doctors and operational requirements."/>
  <section className="section"><div className="container grid-2" style={{alignItems:"start"}}>
    <div><span className="eyebrow">During the demo</span><h2 className="section-title" style={{fontSize:44}}>A walkthrough of your workflow.</h2><div className="feature-list" style={{gridTemplateColumns:"1fr"}}><span>Appointment booking and calendar</span><span>Patient directory and history</span><span>Doctor and staff access</span><span>Prescription and medicine management</span><span>Payment and revenue overview</span><span>Applicable integrations</span></div></div>
    <LeadForm mode="demo"/>
  </div></section>
</>}
