import { useEffect, useState } from 'react'
import { apiRequest } from '../components/apiRequest'
import { downloadResults, resultOutcome } from '../components/resultExport'
import './CaosceDashboard.css'
import './CaosceResults.css'

const value = x => x == null ? '—' : x
export default function CaosceResults({token, user}) {
  const [exams,setExams]=useState([]), [examId,setExamId]=useState(''), [rows,setRows]=useState([])
  const [error,setError]=useState(''), [loading,setLoading]=useState(false), [busy,setBusy]=useState(false), [search,setSearch]=useState(''), [revision,setRevision]=useState(0), [progress,setProgress]=useState('')
  const allowed=user?.roles?.some(r=>['SuperAdministrator','CentreAdministrator','Examiner','Invigilator','Auditor'].includes(r))
  useEffect(()=>{
    if(!allowed) return
    const controller=new AbortController()
    apiRequest(token,'/api/caosce-examinations',{signal:controller.signal}).then(data=>setExams(Array.isArray(data)?data:[])).catch(e=>{if(e.name!=='AbortError')setError(e.message)})
    return ()=>controller.abort()
  },[token,allowed])
  useEffect(()=>{
    setRows([])
    if(!allowed || !examId) return
    const controller=new AbortController()
    setLoading(true);setError('')
    const reconcile = user?.roles?.some(r => ['SuperAdministrator','CentreAdministrator'].includes(r))
      ? apiRequest(token, '/api/caosce-results/recalculate/' + encodeURIComponent(examId), {method:'POST', signal:controller.signal})
      : Promise.resolve()
    reconcile.then(() => apiRequest(token,'/api/caosce-results?examinationId='+encodeURIComponent(examId),{signal:controller.signal}))
      .then(data=>setRows(Array.isArray(data)?data:[])).catch(e=>{if(e.name!=='AbortError')setError(e.message)})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[token,examId,revision,allowed])
  async function exportAll() {
    setBusy(true);setError('')
    try {
      setProgress('Preparing combined examination results…')
      if (user?.roles?.some(r => ['SuperAdministrator','CentreAdministrator'].includes(r))) await apiRequest(token, '/api/caosce-results/recalculate/' + encodeURIComponent(examId), {method:'POST'})
      const data = await apiRequest(token, '/api/caosce-results?examinationId=' + encodeURIComponent(examId))
      if (!Array.isArray(data)) throw new Error('The server returned an invalid result list.')
      const examinationName = exams.find(e => e.id === examId)?.name || ''
      downloadResults(data.map(r => ({...r, examinationName: r.examinationName || examinationName})), 'CAOSCE-results')
    } catch(e){setError('Download not created. '+e.message)}
    finally{setBusy(false);setProgress('')}
  }
  const visible=rows.filter(r=>[r.candidateName,r.examinationNumber,r.registrationNumber].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase())))
  if(!allowed)return <div className="alert error">You do not have permission to view CAOSCE results.</div>
  return <div className="caosce-live caosce-results">
    <header><span className="eyebrow">Clinical Examination</span><h1>CAOSCE Results</h1><p>Candidate scores and remarks for the selected examination.</p></header>
    {error && <div className="alert error" role="alert">{error}</div>}
    <div className="live-toolbar">
      <label>Examination<select value={examId} disabled={busy} onChange={e=>{setExamId(e.target.value);setSearch('')}}><option value="">Select examination</option>{exams.map(e=><option key={e.id} value={e.id}>{e.name} ({e.code})</option>)}</select></label>
      <button disabled={!examId||busy||loading} onClick={()=>setRevision(x=>x+1)}>Refresh</button>
      <button disabled={!rows.length||busy||loading} onClick={exportAll}>Download results CSV</button>
    </div>
    {progress && <p role="status">{progress}</p>}
    {examId && <section className="admin-section-card">
      <div className="live-toolbar"><h2>Candidate results ({rows.length})</h2><label>Find candidate<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or examination number"/></label></div>
      <p>Remarks show Pass, Fail or Pending. The download includes one row per candidate with the combined examination score.</p>
      {loading ? <p role="status">Loading results…</p> : <div className="session-table-wrap"><table className="session-table"><thead><tr>{['Examination Number','Candidate Name','Examination','Score','Percentage','Remarks'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
      {visible.map(r=><tr key={r.allocationId}><td>{r.examinationNumber}</td><td>{r.candidateName}</td><td>{r.examinationName || exams.find(e=>e.id===examId)?.name || '—'}</td><td>{value(r.score)} / {value(r.maximumScore)}</td><td>{r.percentageScore == null ? '—' : Number(r.percentageScore).toFixed(2) + '%'}</td><td>{resultOutcome(r)}</td></tr>)}
      {!visible.length && <tr><td colSpan="6">No results match this selection.</td></tr>}
      </tbody></table></div>}
    </section>}
  </div>
}
