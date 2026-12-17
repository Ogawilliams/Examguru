import './ProcedureAssessment.css'

export default function ProcedureAssessment({ header, session, checklist, loading, busy, error, message, score, maximum, percentage, scored, saved, criticalFailure, comments, onComments, onChange, options, onBack, onSave, onSubmit }) {
  return <div className="examiner-portal assessment-page">
    {header}
    <nav className="assessment-nav" aria-label="Assessment navigation">
      <button disabled={busy} onClick={onBack}>← Candidate list</button>
      <span aria-current="page">Current station · Assessment</span>
    </nav>
    <main className="assessment-content">
      {error && <div className="assessment-alert error" role="alert">{error}</div>}
      {message && <div className="assessment-alert" role="status">{message}</div>}
      <section className="assessment-overview">
        <div className="assessment-panel"><h2>Station information</h2><div className="assessment-panel-body"><strong>Station {session.stationNumber}: {session.stationName}</strong><p>{session.examinationName} {session.examinationCode && `· ${session.examinationCode}`}</p></div></div>
        <div className="assessment-panel"><h2>Candidate details</h2><div className="assessment-panel-body"><span>Examination number</span><strong>{session.examinationNumber || '—'}</strong><p>{session.candidateName}</p></div></div>
        <div className="assessment-panel"><h2>Assessment session</h2><div className="assessment-panel-body"><strong>{session.durationMinutes} minutes allowed</strong><p className="assessment-session-status">In progress</p><small>Submit and lock when marking is complete.</small></div></div>
      </section>
      {session.examinerInstructions && <details className="assessment-instructions"><summary>Examiner instructions</summary><p>{session.examinerInstructions}</p></details>}
      <div className="assessment-layout">
        <section className="assessment-panel assessment-checklist"><h2>Assessment checklist <span>{scored} / {checklist.length} marked</span></h2>
          <p className="assessment-hint">Select a mark for each step. An empty score is unmarked; zero is a recorded score.</p>
          {loading ? <p className="assessment-panel-body" role="status">Loading checklist…</p> : !checklist.length ? <p className="assessment-panel-body">No checklist items are available for this station.</p> : <div className="assessment-table-scroll"><table><thead><tr><th scope="col">S/N</th><th scope="col">Performance criteria / steps required</th><th scope="col">Score</th></tr></thead><tbody>
            {checklist.map((item, index) => {
              const marked = item.awardedMark !== '' && item.awardedMark != null
              return <tr key={item.id}><td>{index + 1}</td><td><strong>{item.criterion}</strong>{item.isCritical && <span className="assessment-critical-label">Critical</span>}{item.description && <p>{item.description}</p>}
                {item.isCritical && <label className="assessment-critical-check"><input type="checkbox" checked={Boolean(item.criticalItemFailed)} disabled={busy} onChange={e => onChange(item.id, 'criticalItemFailed', e.target.checked)} /> Critical step failed</label>}
                <details className="assessment-row-note"><summary>Comment{item.comment ? ' · added' : ''}</summary><textarea aria-label={`Comment for ${item.criterion}`} value={item.comment || ''} disabled={busy} onChange={e => onChange(item.id, 'comment', e.target.value)} rows={2} /></details>
              </td><td><div className="assessment-score-options" role="group" aria-label={`Score for ${item.criterion}`}>
                {options(item.maximumMark).map(value => <button key={value} type="button" disabled={busy} aria-pressed={marked && Number(item.awardedMark) === value} onClick={() => onChange(item.id, 'awardedMark', String(value))}>{value}</button>)}
              </div><label className="assessment-exact-score">Mark <input aria-label={`Exact mark for ${item.criterion}`} type="number" min="0" max={item.maximumMark} step="any" value={item.awardedMark ?? ''} disabled={busy} onChange={e => onChange(item.id, 'awardedMark', e.target.value)} /> / {item.maximumMark}</label><small className="assessment-save-state">{item.hasSavedScore ? 'Saved' : marked ? 'Unsaved changes' : 'Not marked'}</small></td></tr>
            })}
          </tbody></table></div>}
        </section>
        <aside className="assessment-sidebar">
          <section className="assessment-panel"><h2>Live score</h2><div className="assessment-panel-body"><div className="assessment-total">{score}<span> / {maximum}</span></div><progress aria-label="Current score percentage" value={Math.min(100, Math.max(0, Number(percentage)))} max="100" /><strong>{percentage}%</strong><p>{scored} of {checklist.length} criteria marked<br />{saved} of {checklist.length} scores saved</p><small>Provisional until submitted.</small>{criticalFailure && <p className="assessment-critical-warning" role="status">A critical step is marked as failed. Existing critical-failure rules apply.</p>}</div></section>
          <section className="assessment-panel"><h2><label htmlFor="assessment-general-comments">General comments</label></h2><div className="assessment-panel-body"><textarea id="assessment-general-comments" rows={6} value={comments} disabled={busy} onChange={e => onComments(e.target.value)} placeholder="Add your overall assessment…" /><small>General comments are saved when you submit and lock the score.</small></div></section>
        </aside>
      </div>
    </main>
    <footer className="assessment-footer"><span>{busy ? 'Saving assessment…' : `${scored} / ${checklist.length} criteria marked`}</span><button disabled={busy} onClick={onBack}>Candidate list</button><button className="assessment-save" disabled={busy || loading || !scored} onClick={onSave}>Save draft scores</button><button className="assessment-submit" disabled={busy || loading || !checklist.length || scored !== checklist.length} onClick={onSubmit}>Submit &amp; lock score</button></footer>
  </div>
}
