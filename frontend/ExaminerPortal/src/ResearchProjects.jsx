import { useEffect, useMemo, useState } from 'react'

function ResearchProjects({ token, onBack }) {
  const [examinations, setExaminations] = useState([])
  const [selectedExamId, setSelectedExamId] = useState('')
  const [detail, setDetail] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(false)
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function headers(json = false) {
    const h = { Authorization: `Bearer ${token}` }
    if (json) h['Content-Type'] = 'application/json'
    return h
  }

  async function read(response) {
    const type = response.headers.get('content-type') || ''
    if (type.includes('application/json')) return response.json()
    const text = await response.text()
    return text || null
  }

  async function api(url, options, fallback) {
    const response = await fetch(url, options)
    const data = await read(response)
    if (!response.ok) throw new Error(typeof data === 'string' ? data : data?.message || data?.Message || data?.title || fallback)
    return data
  }

  async function loadExaminations() {
    setLoading(true); setError('')
    try {
      const data = await api('/api/caosce-research-projects/my-examinations', { headers: headers() }, 'Unable to load Research Project assignments.')
      const rows = Array.isArray(data) ? data : []
      setExaminations(rows)
      if (!selectedExamId && rows.length) setSelectedExamId(rows[0].id)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function loadScores(examId) {
    setLoading(true); setError('')
    try {
      const data = await api(`/api/caosce-research-projects/${examId}/scores`, { headers: headers() }, 'Unable to load candidate scores.')
      setDetail(data)
      const next = {}
      for (const row of data?.candidates || []) next[row.candidateId] = { score: row.researchProject?.score ?? '', examinerComment: row.researchProject?.examinerComment ?? '' }
      setDrafts(next)
    } catch (err) { setError(err.message); setDetail(null) } finally { setLoading(false) }
  }

  useEffect(() => { loadExaminations() }, [token])
  useEffect(() => { if (selectedExamId) loadScores(selectedExamId) }, [selectedExamId])

  function update(candidateId, field, value) {
    setDrafts((current) => ({ ...current, [candidateId]: { ...(current[candidateId] || {}), [field]: value } }))
  }

  async function save(candidateId, submit) {
    const draft = drafts[candidateId] || {}
    if (draft.score === '' || Number.isNaN(Number(draft.score))) return setError('Enter a valid score.')
    setSavingId(candidateId); setError(''); setMessage('')
    try {
      const data = await api(`/api/caosce-research-projects/${selectedExamId}/scores/${candidateId}`, {
        method: 'PUT', headers: headers(true), body: JSON.stringify({ score: Number(draft.score), examinerComment: draft.examinerComment || null, submit })
      }, 'Unable to save Research Project score.')
      setMessage(data?.message || 'Score saved.')
      await loadScores(selectedExamId)
      await loadExaminations()
    } catch (err) { setError(err.message) } finally { setSavingId(null) }
  }

  const selected = useMemo(() => examinations.find((x) => x.id === selectedExamId) || null, [examinations, selectedExamId])

  return (
    <main className="examiner-main">
      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}
      <section className="page-heading"><div><span className="eyebrow">Research Project</span><h1>Pre-CAOSCE Project Scoring</h1><p>Enter and submit every allocated candidate's Research Project score before CAOSCE activation.</p></div><div style={{ display: 'flex', gap: 10 }}><button className="secondary-button" type="button" onClick={loadExaminations} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh'}</button><button className="secondary-button" type="button" onClick={onBack}>Procedure Stations</button></div></section>

      <section className="content-card" style={{ marginBottom: 20 }}><div className="section-heading"><div><span className="eyebrow">Assignment</span><h2>CAOSCE Examination</h2></div></div><label style={{ display: 'grid', gap: 8, maxWidth: 700 }}><span>Research Project Examination</span><select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}><option value="">Select examination</option>{examinations.map((exam) => <option key={exam.id} value={exam.id}>{exam.code} — {exam.name} ({exam.status})</option>)}</select></label></section>

      {selected && detail && <><section className="summary-grid"><article className="summary-card"><span>Candidates</span><strong>{detail.candidateCount || 0}</strong></article><article className="summary-card"><span>Submitted</span><strong>{detail.submittedCount || 0}</strong></article><article className="summary-card"><span>Maximum Score</span><strong>{detail.researchProjectMaximumScore || 0}</strong></article><article className="summary-card"><span>Readiness</span><strong>{detail.ready ? 'READY' : 'PENDING'}</strong></article></section>
      <section className="content-card"><div className="section-heading"><div><span className="eyebrow">Candidate Scores</span><h2>{selected.name}</h2></div></div>{(detail.candidates || []).length === 0 ? <div className="empty-state">No candidates allocated.</div> : <div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr><th>Candidate</th><th>Exam No.</th><th>Score</th><th>Comment</th><th>Status</th><th>Action</th></tr></thead><tbody>{(detail.candidates || []).map((row) => {
        const draft = drafts[row.candidateId] || {}
        const submitted = row.researchProject?.status === 'Submitted'
        return <tr key={row.candidateId}><td><strong>{row.candidateName}</strong></td><td>{row.examinationNumber || row.registrationNumber || '—'}</td><td><input type="number" min="0" max={detail.researchProjectMaximumScore} step="0.01" value={draft.score ?? ''} onChange={(e) => update(row.candidateId, 'score', e.target.value)} disabled={selected.status !== 'Draft' || submitted} style={{ width: 100 }} /> / {detail.researchProjectMaximumScore}</td><td><input value={draft.examinerComment ?? ''} onChange={(e) => update(row.candidateId, 'examinerComment', e.target.value)} disabled={selected.status !== 'Draft' || submitted} placeholder="Optional" /></td><td>{row.researchProject?.status || 'Pending'}</td><td>{submitted ? 'Submitted' : <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button compact" type="button" onClick={() => save(row.candidateId, false)} disabled={savingId === row.candidateId || selected.status !== 'Draft'}>Save</button><button className="primary-button compact" type="button" onClick={() => save(row.candidateId, true)} disabled={savingId === row.candidateId || selected.status !== 'Draft'}>{savingId === row.candidateId ? 'Saving...' : 'Submit'}</button></div>}</td></tr>
      })}</tbody></table></div>}</section></>}
    </main>
  )
}

export default ResearchProjects
