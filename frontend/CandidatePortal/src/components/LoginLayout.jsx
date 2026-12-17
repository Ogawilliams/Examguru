function LoginLayout({
  logo = 'EG',
  brandName = 'ExamGuru',
  portalLabel = 'Secure Portal',
  backgroundImage = '',
  gradient = 'linear-gradient(135deg, #111827 0%, #312e81 58%, #4338ca 100%)',
  primaryButtonColor = 'var(--primary-brand)',
  welcomeMessage = 'Secure access to your examination workspace.',
  welcomeTitle = 'Welcome to ExamGuru',
  welcomeKicker = 'Secure Examination Platform',
  formTitle = 'Welcome back',
  formIntro = 'Enter your credentials to continue.',
  footerText = 'ExamGuru Examination Management System',
  children,
}) {
  const brandedBackground = backgroundImage
    ? `linear-gradient(135deg, rgba(15, 23, 42, 0.90), rgba(30, 41, 59, 0.74)), url("${backgroundImage}")`
    : gradient

  const style = {
    '--login-accent': primaryButtonColor,
    '--login-bg': brandedBackground,
  }

  return (
    <main className="login-layout" style={style}>
      <section className="login-layout__brand-panel" aria-label={`${brandName} ${portalLabel}`}>
        <div className="login-layout__brand">
          <div className="login-layout__logo" aria-hidden="true">
            {logo}
          </div>
          <div>
            <strong>{brandName}</strong>
            <span className="login-layout__portal-label">{portalLabel}</span>
          </div>
        </div>

        <div className="login-layout__welcome">
          <span className="login-layout__welcome-kicker">{welcomeKicker}</span>
          <h1>{welcomeTitle}</h1>
          <p>{welcomeMessage}</p>
        </div>

        <div className="login-layout__footer">{footerText}</div>
      </section>

      <section className="login-layout__form-panel">
        <div className="login-layout__form-wrap">
          <div className="login-layout__mobile-brand">
            <div className="login-layout__logo" aria-hidden="true">{logo}</div>
            <div>
              <strong>{brandName}</strong>
              <span className="login-layout__portal-label" style={{ color: 'var(--text-secondary)' }}>
                {portalLabel}
              </span>
            </div>
          </div>

          <header className="login-layout__form-header">
            <span className="eyebrow">{portalLabel}</span>
            <h2>{formTitle}</h2>
            <p>{formIntro}</p>
          </header>

          {children}
        </div>
      </section>
    </main>
  )
}

export default LoginLayout
