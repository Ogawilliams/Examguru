export const questionHeaders = ['QuestionText', 'OptionA', 'OptionB', 'OptionC', 'OptionD', 'CorrectOption', 'MaximumMark', 'DifficultyLevel', 'Explanation']
export const checklistHeaders = ['DisplayOrder', 'Criterion', 'Description', 'MaximumMark', 'IsCritical']

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '')
  const rows = []; let row = [], field = '', quoted = false, closed = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') { quoted = false; closed = true }
      else field += c
    } else if (c === '"') {
      if (field || closed) throw new Error('Invalid CSV quote. Save the file as CSV UTF-8 from Excel.')
      quoted = true
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(field); field = ''; closed = false
      if (c !== ',') { if (row.some(x => x.trim())) rows.push(row); row = []; if (c === '\r' && text[i + 1] === '\n') i++ }
    } else {
      if (closed && !/\s/.test(c)) throw new Error('Unexpected text after a quoted CSV field.')
      if (!closed) field += c
    }
  }
  if (quoted) throw new Error('Unclosed quoted field in CSV.')
  row.push(field); if (row.some(x => x.trim())) rows.push(row)
  return rows
}

export function readImport(text, kind) {
  const table = parseCsv(text); const headers = table.shift()?.map(x => x.trim()) || []
  const expected = kind === 'questions' ? questionHeaders : checklistHeaders
  if (headers.length !== expected.length || new Set(headers).size !== headers.length || expected.some(x => !headers.includes(x))) throw new Error('Headers must match the downloaded template: ' + expected.join(', '))
  if (!table.length || table.length > 300) throw new Error('Use between 1 and 300 data rows per file.')
  const errors = [], rows = [], duplicates = new Set()
  table.forEach((cells, i) => {
    const fail = message => errors.push(`Row ${i + 2}: ${message}`)
    if (cells.length !== headers.length) { fail('Incorrect number of columns.'); return }
    const r = Object.fromEntries(headers.map((h, j) => [h, cells[j].trim()]))
    const mark = Number(r.MaximumMark)
    if (!r.MaximumMark || !Number.isFinite(mark) || mark <= 0) fail('MaximumMark must be greater than zero.')
    if (kind === 'questions') {
      if (!r.QuestionText) fail('QuestionText is required.')
      const identity = r.QuestionText.toLowerCase(); if (duplicates.has(identity)) fail('Duplicate question.'); duplicates.add(identity)
      const options = [r.OptionA, r.OptionB, r.OptionC, r.OptionD]
      if (options.some(x => !x)) fail('All four options are required.')
      if (new Set(options.map(x => x.toLowerCase())).size !== 4) fail('Options must be distinct.')
      if (!['A', 'B', 'C', 'D'].includes(r.CorrectOption.toUpperCase())) fail('CorrectOption must be A, B, C or D.')
      const difficulty = ['Easy', 'Moderate', 'Difficult'].find(x => x.toLowerCase() === r.DifficultyLevel.toLowerCase())
      if (!difficulty) fail('DifficultyLevel must be Easy, Moderate or Difficult.')
      rows.push({ questionText: r.QuestionText, optionA: r.OptionA, optionB: r.OptionB, optionC: r.OptionC, optionD: r.OptionD, correctOption: r.CorrectOption.toUpperCase(), maximumMark: mark, difficultyLevel: difficulty, explanation: r.Explanation })
    } else {
      const order = Number(r.DisplayOrder)
      if (!Number.isSafeInteger(order) || order <= 0) fail('DisplayOrder must be a positive whole number.')
      if (duplicates.has(order)) fail('Duplicate DisplayOrder.'); duplicates.add(order)
      if (!r.Criterion) fail('Criterion is required.')
      if (!['true', 'false'].includes(r.IsCritical.toLowerCase())) fail('IsCritical must be TRUE or FALSE.')
      rows.push({ displayOrder: order, criterion: r.Criterion, description: r.Description, maximumMark: mark, isCritical: r.IsCritical.toLowerCase() === 'true' })
    }
  })
  return { rows, errors }
}

export function templateCsv(kind) {
  const values = kind === 'questions' ? [questionHeaders, ['Replace with question text', 'Option A text', 'Option B text', 'Option C text', 'Option D text', 'A', '1', 'Moderate', 'Replace or leave blank']] : [checklistHeaders, ['1', 'Replace with checklist criterion', 'Replace or leave blank', '2', 'FALSE']]
  return '\uFEFF' + values.map(row => row.map(x => '"' + x.replaceAll('"', '""') + '"').join(',')).join('\r\n') + '\r\n'
}
