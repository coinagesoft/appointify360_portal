import Link from "next/link";
import Image from "next/image";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link className="brand" href="/">
              <span className="brand-mark">
                <Image src="/logoAppointify.png" alt="" width={48} height={48} />
              </span>
              <span className="brand-copy">
                <strong>Appointify360</strong>
                <small>Clinic Management Software</small>
              </span>
            </Link>
            <p className="footer-copy">Clinic management software for appointments, patient records, prescriptions, medicines and payments.</p>
          </div>
          <div>
            <h4>Product</h4>
            <div className="footer-links">
              <Link href="/features">Features</Link>
              <Link href="/solutions">Solutions</Link>
              <Link href="/pricing">Plans &amp; pricing</Link>
              <Link href="/integrations">Integrations</Link>
              <Link href="/faq">FAQ</Link>
            </div>
          </div>
          <div>
            <h4>Implementations</h4>
            <div className="footer-links">
              <Link href="/clients">Our Clients</Link>
              <Link href="/clients/happy-morning">Happy Morning</Link>
              <Link href="/clients/gastroworld">Gastroworld</Link>
            </div>
          </div>
          <div>
            <h4>Company</h4>
            <div className="footer-links">
              <Link href="/contact">Contact</Link>
              <Link href="/demo">Book a Demo</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Appointify360. All rights reserved.</span>
          <span>Built for modern clinics.</span>
        </div>
      </div>
    </footer>
  );
}
