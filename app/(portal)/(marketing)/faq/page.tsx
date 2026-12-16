import type { Metadata } from "next";
import PageHero from "@/components/marketing/PageHero";

export const metadata: Metadata = {title:"FAQ",description:"Frequently asked questions about Appointify360 clinic management software."};

const faqs=[
["What is clinic management software?","Clinic management software brings appointment booking, patient records, doctor and staff workflows, prescriptions, medicines, payments and reporting into one operating platform."],
["Can multiple doctors use the platform?","Yes. The implementation supports multiple doctors, doctor profiles, assignments and doctor-specific availability."],
["Can I manage multiple clinic locations?","Multiple clinic locations are supported where configured, with location details connected to appointment scheduling."],
["Does the software support online appointments?","Yes. Patients can book appointments online and staff can manage schedules, status and rescheduling."],
["Can I manage patient history?","Yes. The patient directory includes contact details, appointment history and access to consultation records."],
["Can I generate digital prescriptions?","Yes. Prescription records can be created and prescription PDFs can be generated with configured clinic letterhead."],
["Does it support WhatsApp?","WhatsApp communication is implemented where configured, including appointment and prescription-sharing workflows."],
["Can I manage payments?","Yes. The system tracks payment status and methods and provides revenue and collection summaries."],
["Can the platform be customised for my clinic?","Yes. Clinic branding, doctors, schedules, services and configured integrations can be adapted to an implementation."],
["How can I schedule a product demo?","Use the Book a Free Demo page to submit your clinic details and requirements."]
];

export default function FAQPage(){return <>
  <PageHero eyebrow="Frequently asked questions" title="Answers about clinic operations and configuration." copy="What is currently implemented, and how the platform can be configured for your practice."/>
  <section className="section"><div className="container faq-list">{faqs.map(([q,a])=><details className="faq-item" key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
</>}
