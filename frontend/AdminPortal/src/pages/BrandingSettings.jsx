import { useEffect, useState } from 'react'



export default function BrandingSettings({ token }) {

  const [form, setForm] = useState({ institutionName: '', shortName: '', tagline: '', brandColor: '#0b4778', candidatePasswordRequired: true })

  const [readingLogo, setReadingLogo] = useState(false)

  const [loading, setLoading] = useState(true)

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')

  const [message, setMessage] = useState('')

  useEffect(() => {

    let alive = true

    fetch('/api/branding').then(async r => { if (!r.ok) throw new Error('Unable to load branding settings.'); return r.json() })

      .then(data => { if (alive) { setForm(data); setLoading(false) } })

      .catch(e => { if (alive) setError(e.message) })

    return () => { alive = false }

  }, [])

  const field = key => e => setForm(current => ({ ...current, [key]: e.target.value }))

  async function chooseLogo(e) {

    const file = e.target.files?.[0]

    e.target.value = ''

    if (!file) return

    setError(''); setMessage('')

    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 1048576) {

      setError('Choose a PNG or JPEG logo smaller than 1 MB.'); return

    }

    setReadingLogo(true)

    try {

      const data = await new Promise((resolve, reject) => {

        const reader = new FileReader()

        reader.onload = () => resolve(reader.result)

        reader.onerror = () => reject(new Error('The logo could not be read.'))

        reader.readAsDataURL(file)

      })

      await new Promise((resolve, reject) => {

        const image = new Image()

        image.onload = () => image.width <= 4096 && image.height <= 4096 ? resolve() : reject(new Error('Use a logo no larger than 4096 × 4096 pixels.'))

        image.onerror = () => reject(new Error('This file is not a readable image.'))

        image.src = data

      })

      setForm(current => ({ ...current, logoDataUrl: data }))

    } catch(e) { setError(e.message) } finally { setReadingLogo(false) }

  }

  async function save(e) {

    e.preventDefault();
    if (form.candidatePasswordRequired === false && !window.confirm('Allow candidates to sign in with examination number only? Anyone who knows a candidate’s number will be able to access that account. Staff and administrator passwords remain required.')) return
    setSaving(true); setError(''); setMessage('')

    try {

      const response = await fetch('/api/branding', { method:'PUT', headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json' }, body:JSON.stringify(form) })

      if (!response.ok) throw new Error(`Unable to save branding (HTTP ${response.status}). Check your administrator access and field lengths.`)

      setForm(await response.json()); window.dispatchEvent(new Event('branding-updated')); setMessage('Branding saved. Refresh other open portals to see the changes.')

    } catch(e) { setError(e.message) } finally { setSaving(false) }

  }

  return <section className="admin-section-card branding-settings"><h2>Institution branding</h2><p>Keep ExamGuru as the software name and personalise this installation for your institution. These details are visible on all three portals, including login screens.</p>

    {error && <p className="alert error" role="alert">{error}</p>}{message && <p className="alert success" role="status">{message}</p>}

    <form onSubmit={save}><label>Institution name<input required maxLength={160} value={form.institutionName} onChange={field('institutionName')} disabled={loading || saving || readingLogo} placeholder="e.g. College of Nursing Sciences" /></label>

      <label>Short name (optional)<input maxLength={30} value={form.shortName} onChange={field('shortName')} disabled={loading || saving || readingLogo} placeholder="e.g. CNS" /></label>

      <label>Tagline (optional)<input maxLength={200} value={form.tagline} onChange={field('tagline')} disabled={loading || saving || readingLogo} /></label>

      <label>Institution logo (optional)<input type="file" accept="image/png,image/jpeg" onChange={chooseLogo} disabled={loading || saving || readingLogo} /></label>

      <small>PNG or JPEG, up to 1 MB. A transparent PNG works best. Select Save branding to apply a replacement or removal.</small>

      {readingLogo && <p role="status">Reading logo…</p>}

      {form.logoDataUrl && <div><img className="branding-logo-preview" src={form.logoDataUrl} alt="Selected institution logo" /><button type="button" className="secondary-button" disabled={saving || readingLogo} onClick={() => setForm(current => ({ ...current, logoDataUrl: null }))}>Remove logo</button></div>}

      <label>Candidate login method
        <select value={form.candidatePasswordRequired === false ? 'number' : 'password'} disabled={loading || saving || readingLogo} onChange={e => setForm(current => ({ ...current, candidatePasswordRequired: e.target.value === 'password' }))}>
          <option value="password">Examination number and password (recommended)</option>
          <option value="number">Examination number only</option>
        </select>
      </label>
      <small>This setting applies to candidate accounts only. Examination-number-only access lets anyone who knows a candidate's number sign in. Existing passwords are retained if you switch back. Already signed-in sessions continue until they expire or sign out.</small>
      <label>Institution colour<input type="color" value={form.brandColor} onChange={field('brandColor')} disabled={loading || saving || readingLogo} /></label>

      <div className="branding-preview" style={{ borderLeftColor:form.brandColor }}><small>PREVIEW · EXAMGURU</small><h3>{form.institutionName || 'Your institution name'}</h3><p>{form.tagline || 'Your institution tagline'}</p></div>

      <div><button className="primary-button" disabled={loading || saving || readingLogo}>{saving ? 'Saving…' : 'Save branding'}</button></div>

    </form></section>

}

