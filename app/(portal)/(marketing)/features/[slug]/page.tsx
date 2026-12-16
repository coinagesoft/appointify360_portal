import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHero from "@/components/marketing/PageHero";
import FeaturePreview, { type FeaturePreviewType } from "@/components/marketing/FeaturePreview";

const features: Record<string,{title:string;description:string;bullets:string[]}>={
 appointments:{title:"Appointment Management",description:"Coordinate every appointment from booking to status updates and rescheduling.",bullets:["Online and offline booking","Date and calendar views","Rescheduling and cancellation","Confirmed, completed, cancelled and no-show statuses","Doctor assignment and consultation location","Configurable available slots"]},
 patients:{title:"Patient Management",description:"Keep patient contact details and clinical visit history in one searchable directory.",bullets:["Central patient directory","Patient search and filtering","Appointment history","Patient statistics","Patient follow-up records","Consultation history access"]},
 staff:{title:"Doctor & Staff Management",description:"Give clinic teams the access and schedules needed for their responsibilities.",bullets:["Admin role","Doctor role","Receptionist role","Pharmacist role","Doctor-specific availability","Role-based module access"]},
 prescriptions:{title:"Digital Prescription Management",description:"Create, store and share prescription records with configurable clinic branding.",bullets:["Create prescription records","Generate prescription PDFs","Custom clinic letterhead","Prescription management","Configured WhatsApp sharing","Configured email sharing"]},
 medicines:{title:"Medicine Management",description:"Maintain an organised medicine catalogue for prescriptions and clinic operations.",bullets:["Medicine database","Medicine categories","Add and edit medicines","Search and filtering","Excel import","Category management"]},
 payments:{title:"Payment & Revenue Management",description:"Monitor clinic payments and revenue from the operating dashboard.",bullets:["Payment status tracking","Payment methods","Revenue dashboard","Daily collection","Monthly and annual revenue","Pending payment tracking"]},
 calendar:{title:"Google Calendar Integration",description:"Connect configured clinic calendars and keep appointments synchronised.",bullets:["Google Calendar connectivity","Calendar event creation","Appointment synchronisation","Google Meet links where configured","Appointment ICS downloads","OAuth configuration"]},
 reminders:{title:"Automated Reminders",description:"Support timely appointments and follow-ups with configurable reminder infrastructure.",bullets:["Configurable reminder intervals","Email reminder infrastructure","WhatsApp notification capabilities","Appointment reminder scheduling","Quiet-hour settings","Follow-up reminders"]},
 availability:{title:"Availability Management",description:"Control doctor schedules, unavailable time and appointment slot duration.",bullets:["Weekly schedules","Appointment slot duration","Buffer time","Doctor-specific schedules","Full-day unavailability","Specific blocked slots"]},
 analytics:{title:"Analytics & Dashboard",description:"Use operational summaries to review clinic activity.",bullets:["Appointment overview","Patient statistics","Revenue statistics","Appointment status breakdown","Payment overview","Filterable admin views"]},
};
const previewTypes: Record<string, FeaturePreviewType> = {
  appointments: "appointments",
  patients: "patients",
  staff: "staff",
  prescriptions: "prescriptions",
  medicines: "medicines",
  payments: "payments",
  calendar: "appointments",
  reminders: "appointments",
  availability: "staff",
  analytics: "payments",
};

export function generateStaticParams(){return Object.keys(features).map(slug=>({slug}))}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const {slug}=await params;
  const feature=features[slug];
  return feature ? {title:feature.title,description:feature.description} : {title:"Feature"};
}

export default async function FeatureDetail({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params; const item=features[slug]; if(!item) notFound();
  return <>
    <PageHero eyebrow="Feature module" title={item.title} copy={item.description}/>
    <section className="section"><div className="container grid-2" style={{alignItems:"center"}}>
      <div><h2 className="section-title" style={{fontSize:44}}>What it supports</h2><div className="feature-list" style={{gridTemplateColumns:"1fr"}}>{item.bullets.map(b=><span key={b}>{b}</span>)}</div></div>
      <FeaturePreview type={previewTypes[slug]}/>
    </div></section>
  </>;
}
