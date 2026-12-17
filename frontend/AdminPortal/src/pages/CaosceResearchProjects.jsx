import './CaosceResearchProjects.css'
import { useEffect, useMemo, useState } from 'react'

function CaosceResearchProjects({ token, user }) {
  const [examinations, setExaminations] = useState([])
  const [examiners, setExaminers] = useState([])
  const [selectedExamId, setSelectedExamId] = useState('')
  const [detail, setDetail] = useState(null)
  const [maximumScore, setMaximumScore] = useState('100')
  const [examinerUserId, setExaminerUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const roles = user?.roles || []
  const canManage = roles.includes('SuperAdministrator') || roles.includes('CentreAdministrator')

  function headers(json = false) {
    const value = { Authorization: `Bearer ${token}` }
    if (json) value['Content-Type'] = 'application/json'
    return value
  }

  async function read(response) {
    const type = response.headers.get('content-type') || ''
    if (type.includes('application/json')) return response.json()
    const text = await response.text()
    return text || null
  }

  function errorMessage(data, fallback) {
    return typeof data === 'string' ? data : data?.message || data?.Message || data?.title || fallback
  }

  async function api(url, options = {}, fallback = 'Request failed.') {
    const response = await fetch(url, options)
    const data = await read(response)
    if (!response.ok) throw new Error(errorMessage(data, fallback))
    return data
  }

  async function loadExaminations() {
    setLoading(true)
    setError('')
    try {
      const data = await api('/api/caosce-research-projects/my-examinations', { headers: headers() }, 'Unable to load CAOSCE Research Projects.')
      const rows = Array.isArray(data) ? data : []
      setExaminations(rows)
      if (!selectedExamId && rows.length) setSelectedExamId(rows[0].id)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadExaminers() {
    if (!canManage) return
    try {
      const data = await api('/api/caosce-research-projects/examiners', { headers: headers() }, 'Unable to load examiners.')
      setExaminers(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadDetail(examId) {
    if (!examId) return setDetail(null)
    setLoading(true)
    setError('')
    try {
      const data = await api(`/api/caosce-research-projects/${examId}/scores`, { headers: headers() }, 'Unable to load Research Project scores.')
      setDetail(data)
      setMaximumScore(String(data?.researchProjectMaximumScore ?? 100))
      setExaminerUserId(data?.researchProjectExaminerUserId || '')
    } catch (err) {
      setError(err.message)
      setDetail(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!token) return
    loadExaminations()
    loadExaminers()
  }, [token])

  useEffect(() => {
    if (selectedExamId) loadDetail(selectedExamId)
  }, [selectedExamId])

  async function saveConfiguration(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const data = await api(`/api/caosce-research-projects/${selectedExamId}/configuration`, {
        method: 'PUT', headers: headers(true),
        body: JSON.stringify({ maximumScore: Number(maximumScore), examinerUserId })
      }, 'Unable to save Research Project setup.')
      setMessage(data?.message || 'Research Project setup saved.')
      await loadExaminations()
      await loadDetail(selectedExamId)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const selectedExam = useMemo(() => examinations.find((x) => x.id === selectedExamId) || null, [examinations, selectedExamId])
  const rows = detail?.candidates || []
  const pending = Math.max(0, (detail?.candidateCount || 0) - (detail?.submittedCount || 0))

  return (
    <div className="caosce-research-page">
      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <section className="page-heading">
        <div>
          <span className="eyebrow">CAOSCE</span>
          <h1>Research Project</h1>
          <p>Configure the project examiner and maximum score, then monitor candidate project scores.</p>
        </div>
        <button type="button" className="secondary-button" onClick={loadExaminations} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh'}</button>
      </section>

      <section className="content-card" style={{ marginBottom: 20 }}>
        <div className="section-heading"><div><span className="eyebrow">Examination</span><h2>Select CAOSCE Examination</h2></div></div>
        <label style={{ display: 'grid', gap: 8, maxWidth: 700 }}>
          <span>CAOSCE Examination</span>
          <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
            <option value="">Select examination</option>
            {examinations.map((exam) => <option key={exam.id} value={exam.id}>{exam.code} — {exam.name} ({exam.status})</option>)}
          </select>
        </label>
      </section>

      {selectedExamId && canManage && (
        <section className="content-card" style={{ marginBottom: 20 }}>
          <div className="section-heading"><div><span className="eyebrow">Configuration</span><h2>Research Project Setup</h2></div></div>
          <form onSubmit={saveConfiguration} className="research-setup-form">
            <label style={{ display: 'grid', gap: 8 }}><span>Maximum Score</span><input type="number" min="0.01" step="0.01" value={maximumScore} onChange={(e) => setMaximumScore(e.target.value)} required /></label>
            <label style={{ display: 'grid', gap: 8 }}><span>Research Project Examiner</span><select value={examinerUserId} onChange={(e) => setExaminerUserId(e.target.value)} required><option value="">Select examiner</option>{examiners.map((examiner) => <option key={examiner.id} value={examiner.id}>{examiner.fullName} ({examiner.username})</option>)}</select></label>
            <button className="primary-button" type="submit" disabled={saving || selectedExam?.status !== 'Draft'}>{saving ? 'Saving...' : 'Save Setup'}</button>
          </form>
        </section>
      )}

      {detail && (
        <>
          <section className="summary-grid" style={{ marginBottom: 20 }}>
            <article className="summary-card"><span>Allocated</span><strong>{detail.candidateCount || 0}</strong></article>
            <article className="summary-card"><span>Submitted</span><strong>{detail.submittedCount || 0}</strong></article>
            <article className="summary-card"><span>Pending</span><strong>{pending}</strong></article>
            <article className="summary-card"><span>Readiness</span><strong>{detail.ready ? 'READY' : 'NOT READY'}</strong></article>
          </section>

          <section className="content-card">
            <div className="section-heading"><div><span className="eyebrow">Admin Breakdown</span><h2>Candidate Research Project Scores</h2><p>This detailed component remains hidden from candidates and printed final results.</p></div></div>
            {rows.length === 0 ? <div className="empty-state">No candidates allocated.</div> : (
              <div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr><th>Candidate</th><th>Exam No.</th><th>Project Score</th><th>Status</th><th>Examiner</th></tr></thead><tbody>
                {rows.map((row) => <tr key={row.candidateId}><td><strong>{row.candidateName}</strong></td><td>{row.examinationNumber || row.registrationNumber || '—'}</td><td>{row.researchProject ? `${row.researchProject.score} / ${detail.researchProjectMaximumScore}` : 'Not scored'}</td><td>{row.researchProject?.status || 'Pending'}</td><td>{row.researchProject?.examinerName || '—'}</td></tr>)}
              </tbody></table></div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default CaosceResearchProjects
