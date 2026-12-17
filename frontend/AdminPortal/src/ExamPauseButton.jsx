import { useState } from 'react'

export default function ExamPauseButton({ examination, kind, token, onChanged, onError }) {
  const [busy, setBusy] = useState(false)
  if (!['Active','Paused'].includes(examination.status)) return null
  const pause = examination.status === 'Active'
  async function change() {
    if (!window.confirm(pause ? 'Deactivate this examination and pause everyone? Remaining time and saved work will be preserved.' : 'Activate this examination and resume everyone with their remaining time?')) return
    setBusy(true)
    try {
      const response = await fetch(`/api/exam-pause/${kind}/${examination.id}/${pause ? 'pause' : 'resume'}`, { method:'POST', headers:{ Authorization:`Bearer ${token}` } })
      if (!response.ok) throw new Error(`Unable to ${pause ? 'deactivate' : 'activate'} the examination (HTTP ${response.status}).`)
      await onChanged()
    } catch(e) { onError(e.message) } finally { setBusy(false) }
  }
  return <button type="button" className="small-action-button" disabled={busy} onClick={change}>{busy ? 'Working…' : pause ? 'Deactivate / Pause' : 'Activate / Resume'}</button>
}
