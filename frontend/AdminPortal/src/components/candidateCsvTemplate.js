export const candidateHeaders = ['ExaminationNumber','RegistrationNumber','FirstName','MiddleName','LastName','Gender','PhoneNumber','EmailAddress','InstitutionCode','ProgrammeCode','ExaminationPeriodName','ExaminationPeriodYear','InitialPassword']
export function candidateCsv(sample = true) {
  const rows = [candidateHeaders]
  if (sample) rows.push(['REPLACE_EXAM_NUMBER','REPLACE_REG_NUMBER','Sample','','Candidate','Female','08000000000','candidate@example.com','REPLACE_INSTITUTION_CODE','REPLACE_PROGRAMME_CODE','REPLACE_PERIOD_NAME','2026','REPLACE_WITH_UNIQUE_PASSWORD'])
  return '\uFEFF' + rows.map(row => row.map(x => '"' + x.replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n'
}
export function downloadCandidateCsv(sample) {
  const url=URL.createObjectURL(new Blob([candidateCsv(sample)],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=sample?'Candidate-import-sample.csv':'Candidate-import-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
