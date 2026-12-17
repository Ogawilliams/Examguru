import { useState } from 'react'
import { readImport, templateCsv } from './caosceCsv'
import './CaosceBulkImport.css'

export default function CaosceBulkImport({ token, kind = 'questions', programmes = [], stationId, disabled = false, onImported }) {
  const [open, setOpen] = useState(false), [programmeId, setProgrammeId] = useState(''), [rows, setRows] = useState([]), [errors, setErrors] = useState([]), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [fileKey, setFileKey] = useState(0)
  const questions = kind === 'questions'
  function download() {
    const url = URL.createObjectURL(new Blob([templateCsv(kind)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = questions ? 'CAOSCE-questions-template.csv' : 'CAOSCE-checklist-template.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function choose(file) {
    setRows([]); setErrors([]); setMessage('')
    if (!file) return
    if (file.size > 2_000_000) { setErrors(['File must be smaller than 2 MB.']); return }
    try { const data = readImport(await file.text(), kind); setRows(data.rows); setErrors(data.errors) } catch (err) { setErrors([err.message]) }
  }
  async function submit() {
    if (busy || disabled || !rows.length || errors.length || (questions && !programmeId)) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch(questions ? '/api/caosce-import/questions' : `/api/caosce-import/stations/${stationId}/checklist`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ programmeId: questions ? programmeId : undefined, rows }) })
      const text = await response.text(); let data; try { data = JSON.parse(text) } catch { data = text }
      if (!response.ok) { setErrors([`HTTP ${response.status}: ${typeof data === 'string' ? data : data?.message || data?.title || 'Import failed.'}`, ...(Array.isArray(data?.errors) ? data.errors : [])]); return }
      setMessage(data?.message || 'Import completed.'); setRows([]); setFileKey(x => x + 1); await onImported?.()
    } catch (err) { setErrors([err.message + ' Check the bank/station before retrying: the server may have received the import.']) } finally { setBusy(false) }
  }
  return <section className="caosce-import"><div className="bulk-actions"><button type="button" disabled={disabled || busy} onClick={() => setOpen(x => !x)}>Bulk import {questions ? 'questions' : 'checklist'}…</button><button type="button" onClick={download}>Download {questions ? 'question' : 'checklist'} CSV template</button></div>
    {open && <div className="bulk-panel"><h3>Import {questions ? 'CAOSCE questions' : 'procedure checklist'}</h3><p>Open the template in Excel, replace the example row, then save as CSV UTF-8. Maximum 300 rows. Quoted commas and multiline text are supported.</p><p>{questions ? 'Imports create Draft questions with four options. Review and approve them in the question bank, then bulk-add approved questions to a Question station.' : 'Items are added to this station. DisplayOrder must not overlap existing items. Existing items are preserved; the maximum score updates automatically.'}</p>
      {questions && <label>Programme<select value={programmeId} disabled={busy} onChange={e => setProgrammeId(e.target.value)}><option value="">Select programme</option>{programmes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      <label>CSV file<input key={fileKey} type="file" accept=".csv,text/csv" disabled={busy} onChange={e => choose(e.target.files?.[0])} /></label>
      {errors.length > 0 && <div role="alert" className="alert error"><ul>{errors.map((error, i) => <li key={i}>{error}</li>)}</ul><p>Correct the file and select it again. No automatic retry is performed.</p></div>}
      {message && <p role="status" className="alert success">{message}</p>}
      {!!rows.length && <><p>{rows.length} rows read · {errors.length} errors</p><div className="bulk-preview"><table><thead><tr><th>Row</th><th>{questions ? 'Question' : 'Criterion'}</th><th>Marks</th><th>{questions ? 'Correct option' : 'Order'}</th></tr></thead><tbody>{rows.slice(0,10).map((r,i) => <tr key={i}><td>{i+2}</td><td>{r.questionText || r.criterion}</td><td>{r.maximumMark}</td><td>{r.correctOption || r.displayOrder}</td></tr>)}</tbody></table></div><p>Preview shows the first 10 rows. All {rows.length} rows will be imported together.</p></>}
      <button type="button" onClick={submit} disabled={disabled || busy || !rows.length || errors.length > 0 || (questions && !programmeId)}>{busy ? 'Importing…' : `Import ${rows.length} rows`}</button>
    </div>}
  </section>
}
