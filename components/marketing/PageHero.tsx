import Link from "next/link";

export default function PageHero({eyebrow,title,copy,cta=true}:{eyebrow:string;title:string;copy:string;cta?:boolean}) {
  return (
    <section className="page-hero">
      <div className="container">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
        {cta&&<div className="cta-actions" style={{marginTop:24}}>
          <Link className="btn btn-primary" href="/demo">Book a Free Demo</Link>
          <Link className="btn btn-secondary" href="/contact">Contact Our Team</Link>
        </div>}
      </div>
    </section>
  );
}
