import Link from "next/link";

export default function GalleryPage() {
  return (
    <div className="gallery-page">
      <header className="gallery-header"><div className="container"><Link href="/" className="brand"><span className="brand-mark"><img src="/logoAppointify.png" alt="Appointify" /></span>Appointify</Link><span>Design system gallery</span></div></header>
      <main className="container gallery-content">
        <section><div className="gallery-title"><span>Foundation</span><h1>Design system</h1></div><div className="gallery-grid">
          <article className="gallery-card"><h2>Buttons</h2><div className="gallery-stack"><button className="btn btn-primary">Primary</button><button className="btn btn-cta">Call to action</button><button className="btn btn-ghost">Ghost</button></div></article>
          <article className="gallery-card"><h2>Inputs</h2><div className="gallery-stack"><input className="input" placeholder="Text input" /><select className="select"><option>Select option</option></select><input className="input" type="date" /></div></article>
          <article className="gallery-card"><h2>Badges & states</h2><div className="gallery-stack horizontal"><span className="status-badge confirmed">Confirmed</span><span className="status-badge pending">Pending</span><span className="status-badge paid">Paid</span></div></article>
          <article className="gallery-card"><h2>Cards & stat</h2><div className="stat-card"><span className="stat-icon purple">12</span><div><small>Appointments</small><strong>12</strong></div></div></article>
          <article className="gallery-card"><h2>Table</h2><div className="table-wrap"><table className="dashboard-table"><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody><tr><td>Patient visit</td><td><span className="status-badge confirmed">Confirmed</span></td></tr></tbody></table></div></article>
          <article className="gallery-card"><h2>Tabs & progress</h2><div className="gallery-tabs"><button className="active">Details</button><button>History</button></div><div className="gallery-progress"><span /><span /><span /></div></article>
          <article className="gallery-card"><h2>Chart</h2><div className="gallery-bars">{[42,68,55,78,64,88].map((value,index)=><span key={index} style={{height:`${value}%`}} />)}</div></article>
          <article className="gallery-card"><h2>Empty & loading</h2><div className="gallery-empty">No records yet</div><div className="gallery-skeleton" /></article>
        </div></section>
      </main>
    </div>
  );
}
