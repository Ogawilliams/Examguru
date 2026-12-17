import { useEffect, useState } from 'react'
import './InstitutionBranding.css'

export default function InstitutionBranding({ portal }) {
  const [logoFailed, setLogoFailed] = useState(false)
  const [branding, setBranding] = useState(null)
  useEffect(() => {
    let alive = true
    const update = async () => {
      try {
        const response = await fetch('/api/branding', { cache: 'no-store' })
        if (!response.ok) return
        const data = await response.json()
        if (alive) { setBranding(data); setLogoFailed(false); document.title = `${data.shortName || data.institutionName || 'ExamGuru'} Â· ${portal} Â· ExamGuru` }
      } catch { /* Keep the portal available when branding cannot be loaded. */ }
    }
    update()
    window.addEventListener('branding-updated', update)
    return () => { alive = false; window.removeEventListener('branding-updated', update) }
  }, [portal])
  if (!branding?.institutionName) return null
  return <div className="institution-brand-strip" style={{ borderColor: branding.brandColor }}>
    {branding.logoDataUrl && !logoFailed ? <img className="institution-brand-logo" src={branding.logoDataUrl} alt={`${branding.institutionName} logo`} onError={() => setLogoFailed(true)} /> : (    <span className="institution-brand-mark" style={{ background: branding.brandColor }} aria-hidden="true">{(branding.shortName || branding.institutionName).slice(0, 2).toUpperCase()}</span>)}

    <div><strong>{branding.institutionName}</strong>{branding.tagline && <span>{branding.tagline}</span>}</div>
    <small>ExamGuru Â· {portal}</small>
  </div>
}
