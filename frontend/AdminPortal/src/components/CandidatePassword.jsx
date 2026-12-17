import { useState } from 'react'
import { apiRequest } from '../components/apiRequest'
import '../pages/CaosceDashboard.css'

export default function CandidatePassword({ token, candidate, onClose, onSaved }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [reason, setReason] = useState('')
  const [mustChange, setMustChange] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  async function save(event) {
    event.preventDefault()
    if (busy) return
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true); setError('')
    try {
      await apiRequest(token, '/api/candidates/' + candidate.id + '/password', { method: 'POST', body: JSON.stringify({ newPassword: password, confirmPassword: confirm, mustChangePassword: mustChange, reason: reason.trim() }) })
      setPassword(''); setConfirm(''); setReason(''); setSaved(true); onSaved?.()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return <section className="candidate-password" aria-label="Change candidate password"><h2>Change password — {candidate.examinationNumber}</h2><p>{candidate.firstName} {candidate.lastName || ''}</p>{error && <p role="alert" className="alert error">{error}</p>}{saved ? <><p role="status">Password changed. Share it privately with the candidate. Existing signed-in sessions are not signed out.</p><button onClick={onClose}>Done</button></> : <form onSubmit={save}><label>New password<input autoFocus type="password" autoComplete="new-password" minLength={4} maxLength={128} required disabled={busy} value={password} onChange={event => setPassword(event.target.value)} /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={4} maxLength={128} required disabled={busy} value={confirm} onChange={event => setConfirm(event.target.value)} /></label><label>Reason<input required maxLength={1000} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label><label className="password-toggle"><input type="checkbox" checked={mustChange} disabled={busy} onChange={event => setMustChange(event.target.checked)} />Require candidate to change this password at next sign-in</label><div className="live-actions"><button disabled={busy || !reason.trim()} type="submit">{busy ? 'Saving…' : 'Change password'}</button><button type="button" disabled={busy} onClick={onClose}>Cancel</button></div></form>}</section>
}
