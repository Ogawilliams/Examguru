function StatCard({ label, value, icon, tone = 'neutral', hint = '' }) {
  return (
    <article className={`admin-stat-card stat-${tone}`}>
      <div className={`stat-icon ${tone}`} aria-hidden="true">
        {icon}
      </div>

      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint ? <span className="stat-hint">{hint}</span> : null}
      </div>
    </article>
  )
}

export default StatCard
