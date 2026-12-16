import Image from "next/image";

export default function DashboardPreview() {
  return (
    <figure className="hero-product-visual" aria-label="Illustration of the Appointify360 clinic overview">
      <div className="hero-overview-window" aria-hidden="true">
        <div className="hero-portal-header">
          <div className="hero-portal-brand">
            <Image src="/logoAppointify.png" alt="" width={32} height={32} />
            <span><strong>Appointify360</strong><small>CLINIC MANAGEMENT PORTAL</small></span>
          </div>
          <span className="hero-portal-role"><i />Clinic Admin</span>
        </div>
        <div className="hero-overview-tabs">
          <span className="active"><i>▥</i>Overview &amp; Analytics</span>
          <span><i>▣</i>Appointments</span>
          <span><i>♙</i>Patient records</span>
          <span><i>▤</i>Payments &amp; billing</span>
          <span><i>◷</i>Doctor schedules</span>
          <span><i>✚</i>Medicines</span>
        </div>
        <div className="hero-overview-content">
          <div className="hero-overview-stats">
            <div className="hero-overview-stat">
              <span className="hero-overview-icon revenue">▣</span>
              <span><strong>Appointments</strong><small>Bookings &amp; queue</small></span>
            </div>
            <div className="hero-overview-stat">
              <span className="hero-overview-icon bookings">▣</span>
              <span><strong>Patient records</strong><small>Patient directory</small></span>
            </div>
            <div className="hero-overview-stat">
              <span className="hero-overview-icon patients">♙</span>
              <span><strong>Doctor schedules</strong><small>Availability</small></span>
            </div>
            <div className="hero-overview-stat">
              <span className="hero-overview-icon pending">◷</span>
              <span><strong>Payments &amp; billing</strong><small>Billing workflow</small></span>
            </div>
          </div>
          <div className="hero-overview-panels">
            <section className="hero-overview-panel">
              <div className="hero-overview-panel-heading">
                <span><strong>Appointments &amp; queue</strong><small>Clinic scheduling overview</small></span>
                <i>•••</i>
              </div>
              <div className="hero-overview-empty">
                <span className="hero-empty-icon">▦</span>
                <span>Appointment activity appears here.</span>
              </div>
            </section>
            <section className="hero-overview-panel">
              <div className="hero-overview-panel-heading">
                <span><strong>Payments &amp; billing</strong><small>Clinic billing overview</small></span>
                <i>•••</i>
              </div>
              <div className="hero-overview-empty">
                <span className="hero-empty-icon">▤</span>
                <span>Payment activity appears here.</span>
              </div>
            </section>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">Illustrative clinic management overview with appointment, patient, doctor, and billing sections.</figcaption>
    </figure>
  );
}
