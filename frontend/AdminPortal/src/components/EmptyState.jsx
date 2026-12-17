function EmptyState({ title, message }) {
  return (
    <div className="empty-state empty-state-compact">
      <svg
        className="empty-state-illustration"
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
      >
        <rect x="24" y="19" width="48" height="58" rx="8" stroke="currentColor" strokeWidth="3" />
        <path d="M38 18.5C38 15.4624 40.4624 13 43.5 13H52.5C55.5376 13 58 15.4624 58 18.5V23H38V18.5Z" stroke="currentColor" strokeWidth="3" />
        <path d="M35 38H61M35 49H61M35 60H52" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="67" cy="67" r="13" fill="var(--card-bg)" stroke="currentColor" strokeWidth="3" />
        <path d="M67 61V67L71 70" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  )
}

export default EmptyState
