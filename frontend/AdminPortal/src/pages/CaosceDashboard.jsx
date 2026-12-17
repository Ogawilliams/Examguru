import { useEffect, useRef, useState } from 'react'
import CandidatePassword from '../components/CandidatePassword'
import { apiRequest } from '../components/apiRequest'
import './CaosceDashboard.css'

export default function CaosceDashboard({ token, user }) {
  const [exams, setExams] = useState([])
  const [examId, setExamId] = useState('')
  const [rows, setRows] = useState([])
  const [detail, setDetail] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [updated, setUpdated] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reset, setReset] = useState(null)
  const [reason, setReason] = useState('')
  const [passwordCandidate, setPasswordCandidate] = useState(null)
  const [revision, setRevision] = useState(0)
  const detailId = useRef(null)
  const canManage = user?.roles?.some(role => ['SuperAdministrator', 'CentreAdministrator'].includes(role))
  const exam = exams.find(item => item.id === examId)

  useEffect(() => {
    if (!canManage) return
    const controller = new AbortController()
    apiRequest(token, '/api/caosce-examinations', { signal: controller.signal })
      .then(data => { const list = Array.isArray(data) ? data : []; setExams(list); setExamId(current => current || list.find(x => x.status === 'Active')?.id || list[0]?.id || '') })
      .catch(err => { if (err.name !== 'AbortError') setError(err.message) })
    return () => controller.abort()
  }, [token, canManage])

  useEffect(() => {
    if (!examId || !canManage) return
    const controller = new AbortController()
    let timer
    async function refresh() {
      setLoading(true)
      try {
        const [data, current] = await Promise.all([
          apiRequest(token, '/api/caosce-candidates?examinationId=' + examId, { signal: controller.signal }),
          apiRequest(token, '/api/caosce-examinations/' + examId, { signal: controller.signal }),
        ])
        if (controller.signal.aborted) return
        setRows(Array.isArray(data) ? data : [])
        setExams(list => list.map(item => item.id === examId ? { ...item, ...current } : item))
        if (detailId.current) {
          const id = detailId.current
          const next = await apiRequest(token, '/api/caosce-candidates/' + id, { signal: controller.signal })
          if (id === detailId.current && !controller.signal.aborted) setDetail(next)
        }
        if (!controller.signal.aborted) { setUpdated(new Date()); setError('') }
      } catch (err) {
        if (err.name !== 'AbortError') setError('Live refresh failed. Displayed data may be out of date. ' + err.message)
      } finally {
        if (!controller.signal.aborted) { setLoading(false); timer = setTimeout(refresh, 10000) }
      }
    }
    refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [examId, token, revision, canManage])

  async function openDetail(row) {
    detailId.current = row.id
    setDetail(null)
    try { const data = await apiRequest(token, '/api/caosce-candidates/' + row.id); if (detailId.current === row.id) setDetail(data) }
    catch (err) { if (detailId.current === row.id) setError(err.message) }
  }
  async function performReset(event) {
    event.preventDefault()
    if (busy || !reason.trim()) return
    setBusy(true); setError(''); setMessage('')
    try {
      const path = reset.all ? '/api/caosce-candidates/reset-examination/' + examId : '/api/caosce-candidates/' + reset.id + '/reset'
      const data = await apiRequest(token, path, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) })
      setMessage(data?.message || 'Reset completed.'); setReset(null); setReason(''); setRevision(x => x + 1)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  if (!canManage) return <div className="alert error">This dashboard is available to administrators only.</div>
  const filtered = rows.filter(row => (row.candidateName + ' ' + row.examinationNumber).toLowerCase().includes(search.toLowerCase()))
  const total = key => rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0)
  return <div className="caosce-live">
    <div className="admin-section-heading"><div><span className="eyebrow">LIVE EXAMINATION</span><h1>CAOSCE Dashboard</h1><p role="status">Refreshes every 10 seconds · {updated ? 'Last updated ' + updated.toLocaleTimeString() : 'Waiting for data'}</p></div>
      <button className="exam-cancel-button" disabled={loading} onClick={() => setRevision(x => x + 1)}>{loading ? 'Refreshing…' : 'Refresh now'}</button></div>
    {error && <div role="alert" className="alert error">{error}</div>}{message && <div role="status" className="alert success">{message}</div>}
    <div className="live-toolbar"><label>Examination<select value={examId} disabled={busy} onChange={event => { setExamId(event.target.value); setRows([]); setDetail(null); detailId.current = null; setUpdated(null); setReset(null); setMessage('') }}><option value="">Select examination</option>{exams.map(item => <option key={item.id} value={item.id}>{item.name} — {item.status}</option>)}</select></label><label>Find candidate<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name or examination number" /></label><span>Status: <strong>{exam?.status || '—'}</strong></span></div>
    <section className="live-stats">{[['Candidates', rows.length], ['Waiting stations', total('pendingStations')], ['In progress', total('inProgressStations')], ['Completed stations', total('completedStations')]].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
    <section className="admin-section-card"><div className="live-toolbar"><h2>Candidate progress</h2><button className="exam-cancel-button" disabled={busy || exam?.status !== 'Active' || !rows.length} onClick={() => { setReset({ all: true, candidateName: 'ALL candidates in ' + exam.name }); setReason('') }}>Reset all candidates…</button></div>
      <div className="session-table-wrap"><table className="session-table"><thead><tr><th>Candidate</th><th>Examination no.</th><th>Status</th><th>Station progress</th><th>Actions</th></tr></thead><tbody>{filtered.map(row => <tr key={row.id}><td>{row.candidateName}</td><td>{row.examinationNumber}</td><td>{row.status}</td><td>{row.completedStations} / {row.totalStations} completed · {row.inProgressStations} in progress</td><td><div className="live-actions"><button onClick={() => openDetail(row)}>View stations</button><button disabled={busy || exam?.status !== 'Active'} onClick={() => { setReset(row); setReason('') }}>Reset candidate…</button><button onClick={() => setPasswordCandidate({ id: row.candidateId, firstName: row.candidateName, examinationNumber: row.examinationNumber })}>Password…</button></div></td></tr>)}</tbody></table></div>
      {!filtered.length && <p>{loading ? 'Loading candidates…' : 'No matching candidates.'}</p>}
    </section>
    {detail && <section className="admin-section-card"><div className="live-toolbar"><h2>{detail.candidateName} — station sessions</h2><button onClick={() => { detailId.current = null; setDetail(null) }}>Close details</button></div><div className="session-table-wrap"><table className="session-table"><thead><tr><th>Station</th><th>Type</th><th>Status</th><th>Examiner</th><th>Started</th><th>Completed</th><th>Score</th></tr></thead><tbody>{detail.stationSessions?.map(item => <tr key={item.id}><td>{item.stationNumber}: {item.stationName}</td><td>{item.stationType}</td><td>{item.status}</td><td>{item.examinerName || 'Unclaimed'}</td><td>{item.startedAtUtc ? new Date(item.startedAtUtc).toLocaleTimeString() : '—'}</td><td>{item.completedAtUtc ? new Date(item.completedAtUtc).toLocaleTimeString() : '—'}</td><td>{item.status === 'Completed' ? item.score + ' / ' + item.maximumScore : '—'}</td></tr>)}</tbody></table></div></section>}
    {reset && <section className="admin-section-card" role="region" aria-label="Confirm candidate reset"><h2>Reset {reset.candidateName}?</h2><p>This clears answers, checklist scores and progress for all six stations. Research Project scores are preserved. This cannot be undone.</p><form onSubmit={performReset}><label>Required reason<input autoFocus required maxLength={1000} value={reason} disabled={busy} onChange={event => setReason(event.target.value)} /></label><div className="live-actions"><button type="submit" disabled={busy || !reason.trim()}>{busy ? 'Resetting…' : 'Confirm reset'}</button><button type="button" disabled={busy} onClick={() => setReset(null)}>Cancel</button></div></form></section>}
    {passwordCandidate && <CandidatePassword key={passwordCandidate.id} token={token} candidate={passwordCandidate} onClose={() => setPasswordCandidate(null)} />}
  </div>
}
