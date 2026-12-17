export function resultOutcome(result) {
  return result.status === 'Completed' ? (result.hasPassed ? 'Pass' : 'Fail') : 'Pending'
}

// Quote every cell and neutralize spreadsheet formulas in user-entered text.
export function csvCell(value) {
  let text = value == null ? '' : String(value)
  if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}

export function fullResultCsv(results) {
  const headers = ['Examination Number', 'Candidate Name', 'Examination', 'Score', 'Percentage', 'Remarks']
  // Use the backend's combined examination result, never individual station rows.
  const rows = results.map(r => [r.examinationNumber, r.candidateName, r.examinationName,
    r.score, r.percentageScore == null ? '' : Number(r.percentageScore).toFixed(2) + '%', resultOutcome(r)])
  return '\uFEFF' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')
}

export function downloadResults(results, filename, format='csv') {
  const blob=new Blob([format==='json' ? JSON.stringify(results,null,2) : fullResultCsv(results)], {type:format==='json'?'application/json':'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a'); a.href=url; a.download=filename+'.'+format; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000)
}
