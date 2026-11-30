export default function PortalFooter() {
  return (
    <footer className="meditro-footer" id="contact">
      <div className="footer-wave-top" aria-hidden="true">
        <svg viewBox="0 0 1440 100" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <path d="M0 40C240 100 480 0 720 40C960 80 1200 10 1440 50V100H0V40Z" fill="#F3F4FF" />
          <path d="M0 40C240 100 480 0 720 40C960 80 1200 10 1440 50" stroke="#DCDEFE" strokeWidth="3" fill="none" />
        </svg>
      </div>
      <div className="footer-main-wrap">
        <span className="deco-shape deco-footer-plus" aria-hidden="true">+</span>
        <div className="container footer-grid-meditro">
          <div className="footer-col-brand">
            <a href="/" className="brand-meditro">
              <span className="brand-logo-icon" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="M12 2v20M2 12h20" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" /></svg>
              </span>
              <span className="brand-text-wrap"><strong>Appointify</strong><small>Clinic management</small></span>
            </a>
            <p className="footer-about-text">Complete clinic management for appointments, patients, payments, medicines and staff.</p>
            <div className="footer-contact-callout">
              <span className="contact-callout-icon" aria-hidden="true">☎</span>
              <div className="contact-callout-info"><span>Contact Us</span><a href="mailto:hello@appointify.com">hello@appointify.com</a></div>
            </div>
          </div>
          <div className="footer-col-links">
            <h3 className="footer-col-title">Quick Links</h3><div className="footer-title-wave" />
            <ul><li><a href="/">Plans</a></li><li><a href="/login">Doctor login</a></li><li><a href="/register">Request a plan</a></li><li><a href="/gallery">Design gallery</a></li></ul>
          </div>
          <div className="footer-col-links">
            <h3 className="footer-col-title">Portal Plans</h3><div className="footer-title-wave" />
            <ul><li><a href="/register?plan=Solo">Solo</a></li><li><a href="/register?plan=Multi">Multi</a></li><li><a href="/register?plan=Full">Full</a></li></ul>
          </div>
          <div className="footer-col-subscribe">
            <h3 className="footer-col-title">Support</h3><div className="footer-title-wave" />
            <div className="footer-clinic-card"><p><strong>Email:</strong> <a href="mailto:hello@appointify.com">hello@appointify.com</a></p><p><strong>Availability:</strong> Mon–Sat, 9:00–18:00</p></div>
            <a href="/register" className="btn-meditro-orange footer-cta-btn">Request a plan</a>
          </div>
        </div>
        <div className="container footer-bottom-meditro"><p>Copyright © 2026 <strong>Appointify</strong>. All rights reserved.</p></div>
      </div>
    </footer>
  );
}
