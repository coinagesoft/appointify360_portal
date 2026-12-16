export type FeaturePreviewType =
  | "appointments"
  | "patients"
  | "staff"
  | "prescriptions"
  | "medicines"
  | "payments";

const headings: Record<FeaturePreviewType, string> = {
  appointments: "Appointment calendar",
  patients: "Patient records",
  staff: "Doctor availability",
  prescriptions: "Digital prescription",
  medicines: "Medicine directory",
  payments: "Payment tracking",
};

const icons: Record<FeaturePreviewType, string> = {
  appointments: "◷",
  patients: "♙",
  staff: "＋",
  prescriptions: "✎",
  medicines: "✚",
  payments: "₹",
};

const activeNavigation: Record<FeaturePreviewType, string> = {
  appointments: "Appointments",
  patients: "Patients",
  staff: "Availability",
  prescriptions: "Patients",
  medicines: "Medicines",
  payments: "Payments",
};

const navigation = ["Overview", "Appointments", "Patients", "Payments", "Availability", "Medicines"];

export default function FeaturePreview({ type }: { type: FeaturePreviewType }) {
  return (
    <div className={`feature-preview feature-preview-${type}`} aria-hidden="true">
      <div className={`preview-window preview-window-${type}`}>
        <div className="preview-portal-header">
          <img src="/logoAppointify.png" alt="" />
          <span className="preview-portal-brand"><strong>Appointify360</strong><small>CLINIC MANAGEMENT PORTAL</small></span>
          <span className="preview-admin-badge"><i /> Clinic Admin</span>
        </div>
        <div className="preview-portal-navigation">{navigation.map(item => <span className={item === activeNavigation[type] ? "is-active" : ""} key={item}>{item}</span>)}</div>
        <div className="preview-screen-content">
        <div className="preview-toolbar">
          <span className={`preview-icon preview-icon-${type}`}>{icons[type]}</span>
          <strong>{headings[type]}</strong>
          <span className="preview-menu">•••</span>
        </div>
        {type === "appointments" && (
          <div className="preview-calendar-content">
            <div className="preview-calendar-label"><span>This week</span><span>‹ &nbsp; ›</span></div>
            <div className="preview-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <span key={day}>{day}</span>)}</div>
            <div className="preview-calendar-grid">{Array.from({ length: 28 }).map((_, i) => <span key={i}/>)}</div>
            <div className="preview-legend"><span>Scheduled</span><span>Available</span></div>
          </div>
        )}
        {type === "patients" && (
          <div className="preview-records-content">
            <div className="preview-search"><span>Search patient records</span><span>⌕</span></div>
            {["Visit history", "Patient details", "Follow-up"].map(label => (
              <div className="preview-record-row" key={label}>
                <span className="preview-avatar">+</span>
                <span className="preview-record-copy"><i/><i/><small>{label}</small></span>
                <span className="preview-chevron">›</span>
              </div>
            ))}
          </div>
        )}
        {type === "staff" && (
          <div className="preview-staff-content">
            <div className="preview-calendar-label"><span>Doctor schedules</span><span className="preview-status">Availability</span></div>
            {["Schedule", "Available", "Clinic hours"].map((label, i) => (
              <div className="preview-staff-row" key={label}>
                <span className={`preview-avatar preview-avatar-${i}`}>+</span>
                <span className="preview-record-copy"><i/><small>{label}</small></span>
                <span className="preview-staff-slots"><i/><i/><i/></span>
              </div>
            ))}
          </div>
        )}
        {type === "prescriptions" && (
          <div className="preview-prescription-content">
            <div className="preview-prescription-title"><span>Rx</span><span>Prescription details</span></div>
            <div className="preview-prescription-block"><small>Patient details</small><i/><i/></div>
            <div className="preview-prescription-block"><small>Prescription</small><i/><i/><i/></div>
            <div className="preview-signature"><i/><span>Digital record</span></div>
          </div>
        )}
        {type === "medicines" && (
          <div className="preview-medicines-content">
            <div className="preview-search"><span>Search medicines</span><span>⌕</span></div>
            <div className="preview-filter-row"><span>All</span><span>Categories</span><span>Recently added</span></div>
            {["Medicine details", "Category", "Medicine details"].map((label, i) => (
              <div className="preview-medicine-row" key={`${label}-${i}`}>
                <span className={`preview-medicine-icon preview-medicine-icon-${i}`}>✚</span>
                <span className="preview-record-copy"><i/><small>{label}</small></span>
                <span className="preview-chevron">›</span>
              </div>
            ))}
          </div>
        )}
        {type === "payments" && (
          <div className="preview-payments-content">
            <div className="preview-payment-summary"><span>Collection tracking</span><i/></div>
            {["Paid", "Pending", "Daily collection"].map((label, i) => (
              <div className="preview-payment-row" key={label}>
                <span className={`preview-payment-icon preview-payment-icon-${i}`}>{i === 0 ? "✓" : i === 1 ? "◷" : "₹"}</span>
                <span className="preview-record-copy"><i/><small>{label}</small></span>
                <span className={`preview-status preview-status-${i}`}>{i === 1 ? "Pending" : "Tracked"}</span>
              </div>
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
