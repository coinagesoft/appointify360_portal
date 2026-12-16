import type { Metadata } from "next";
import LeadForm from "@/components/marketing/LeadForm";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"Contact Us",description:"Contact Appointify360 to discuss clinic management software requirements."};

export default function ContactPage(){return <>
  <PageHero eyebrow="Contact" title="Let’s discuss your clinic workflow." copy="Share your practice details and requirements. We will help you understand the available modules and setup options."/>
  <section className="section"><div className="container grid-2" style={{alignItems:"start"}}>
    <div><span className="eyebrow">Start a conversation</span><h2 className="section-title" style={{fontSize:44}}>Tell us what you need to manage.</h2><p className="section-copy">Appointments, patient history, prescriptions, medicines or revenue reporting can be discussed together in a requirement-focused demo.</p></div>
    <LeadForm mode="contact"/>
  </div></section>
</>}
