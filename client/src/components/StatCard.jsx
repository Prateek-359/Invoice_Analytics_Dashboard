function StatCard({ label, value, helper, icon: Icon, tone }) {
  return (
    <div className={`stat-card${tone ? ` ${tone}` : ""}`}>
      <span className="stat-label">
        {Icon ? <Icon size={16} aria-hidden="true" /> : null}
        {label}
      </span>
      <strong className="stat-value">{value}</strong>
      {helper ? <small className="stat-helper">{helper}</small> : null}
    </div>
  );
}

export default StatCard;
