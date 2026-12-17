import CaosceBulkImport from '../components/CaosceBulkImport'
import { useEffect, useMemo, useState } from 'react'

const makeOption = (displayOrder) => ({
  id: null,
  optionText: '',
  isCorrect: false,
  displayOrder,
})

function CaosceQuestions({ token, user }) {
  const [questions, setQuestions] = useState([])
  const [programmes, setProgrammes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [workingId, setWorkingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [programmeFilter, setProgrammeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [search, setSearch] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState(null)
  const [form, setForm] = useState(createEmptyForm())

  const roles = Array.isArray(user?.roles) ? user.roles : []

  const canManage =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  const canModerate =
    canManage || roles.includes('Moderator')

  useEffect(() => {
    if (token) {
      loadPage()
    }
  }, [token])

  function createEmptyForm() {
    return {
      programmeId: '',
      questionText: '',
      questionType: 'SingleChoice',
      difficultyLevel: 'Moderate',
      maximumMark: '1',
      explanation: '',
      options: [
        makeOption(1),
        makeOption(2),
        makeOption(3),
        makeOption(4),
      ],
    }
  }

  function getHeaders(includeJson = false) {
    const headers = {
      Authorization: `Bearer ${token}`,
    }

    if (includeJson) {
      headers['Content-Type'] = 'application/json'
    }

    return headers
  }

  async function readResponse(response) {
    const contentType = response.headers.get('content-type') || ''

    if (contentType.includes('application/json')) {
      return await response.json()
    }

    const text = await response.text()
    return text || null
  }

  function getErrorMessage(data, fallback) {
    if (typeof data === 'string') {
      return data
    }

    return data?.message || data?.Message || data?.title || fallback
  }

  async function api(url, options = {}, fallback = 'Unable to complete request.') {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...getHeaders(Boolean(options.body)),
        ...(options.headers || {}),
      },
    })

    const data = await readResponse(response)

    if (response.status === 401) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    if (response.status === 403) {
      throw new Error('You do not have permission to perform this CAOSCE action.')
    }

    if (!response.ok) {
      throw new Error(getErrorMessage(data, fallback))
    }

    return data
  }

  async function loadPage() {
    setLoading(true)
    setError('')

    try {
      const [questionData, programmeData] = await Promise.all([
        api('/api/caosce-questions', {}, 'Unable to load CAOSCE questions.'),
        api('/api/programmes', {}, 'Unable to load programmes.'),
      ])

      setQuestions(Array.isArray(questionData) ? questionData : [])
      setProgrammes(Array.isArray(programmeData) ? programmeData : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadQuestions() {
    try {
      const data = await api(
        '/api/caosce-questions',
        {},
        'Unable to refresh CAOSCE questions.'
      )
      setQuestions(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    }
  }

  const filteredQuestions = useMemo(() => {
    const searchValue = search.trim().toLowerCase()

    return questions.filter((question) => {
      if (programmeFilter && String(question.programmeId) !== String(programmeFilter)) {
        return false
      }

      if (statusFilter && question.status !== statusFilter) {
        return false
      }

      if (difficultyFilter && question.difficultyLevel !== difficultyFilter) {
        return false
      }

      if (!searchValue) {
        return true
      }

      const searchable = [
        question.questionText,
        question.programmeName,
        question.programmeCode,
        question.difficultyLevel,
        question.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(searchValue)
    })
  }, [questions, programmeFilter, statusFilter, difficultyFilter, search])

  function updateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function updateOption(index, field, value) {
    setForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => {
        if (optionIndex !== index) {
          if (field === 'isCorrect' && value === true) {
            return { ...option, isCorrect: false }
          }
          return option
        }

        return {
          ...option,
          [field]: value,
        }
      }),
    }))
  }

  function addOption() {
    setForm((current) => ({
      ...current,
      options: [
        ...current.options,
        makeOption(current.options.length + 1),
      ],
    }))
  }

  function removeOption(index) {
    setForm((current) => ({
      ...current,
      options: current.options
        .filter((_, optionIndex) => optionIndex !== index)
        .map((option, optionIndex) => ({
          ...option,
          displayOrder: optionIndex + 1,
        })),
    }))
  }

  function openCreate() {
    setEditingQuestion(null)
    setForm(createEmptyForm())
    setError('')
    setMessage('')
    setShowModal(true)
  }

  async function openEdit(question) {
    setWorkingId(question.id)
    setError('')
    setMessage('')

    try {
      const detail = await api(
        `/api/caosce-questions/${question.id}`,
        {},
        'Unable to load CAOSCE question.'
      )

      setEditingQuestion(detail)
      setForm({
        programmeId: detail.programmeId || '',
        questionText: detail.questionText || '',
        questionType: 'SingleChoice',
        difficultyLevel: detail.difficultyLevel || 'Moderate',
        maximumMark: String(detail.maximumMark ?? 1),
        explanation: detail.explanation || '',
        options: Array.isArray(detail.options) && detail.options.length
          ? detail.options
              .slice()
              .sort((a, b) => Number(a.displayOrder) - Number(b.displayOrder))
              .map((option, index) => ({
                id: option.id,
                optionText: option.optionText || '',
                isCorrect: Boolean(option.isCorrect),
                displayOrder: index + 1,
              }))
          : [makeOption(1), makeOption(2)],
      })
      setShowModal(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setWorkingId(null)
    }
  }

  function validateForm() {
    if (!form.programmeId) {
      return 'Select a programme.'
    }

    if (!form.questionText.trim()) {
      return 'Question text is required.'
    }

    const mark = Number(form.maximumMark)
    if (!Number.isFinite(mark) || mark <= 0) {
      return 'Maximum mark must be greater than zero.'
    }

    if (form.options.length < 2) {
      return 'A CAOSCE SingleChoice question requires at least two options.'
    }

    if (form.options.some((option) => !option.optionText.trim())) {
      return 'Every answer option must contain text.'
    }

    if (form.options.filter((option) => option.isCorrect).length !== 1) {
      return 'Select exactly one correct answer.'
    }

    return null
  }

  async function syncOptions(questionId, existingOptions = []) {
    const existingById = new Map(existingOptions.map((option) => [option.id, option]))
    const retainedIds = new Set(form.options.map((option) => option.id).filter(Boolean))

    for (const existing of existingOptions) {
      if (!retainedIds.has(existing.id)) {
        await api(
          `/api/caosce-questions/${questionId}/options/${existing.id}`,
          { method: 'DELETE' },
          'Unable to remove a CAOSCE question option.'
        )
      }
    }

    for (let index = 0; index < form.options.length; index += 1) {
      const option = form.options[index]
      const payload = {
        optionText: option.optionText.trim(),
        isCorrect: option.isCorrect,
        displayOrder: index + 1,
      }

      if (option.id && existingById.has(option.id)) {
        await api(
          `/api/caosce-questions/${questionId}/options/${option.id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
          'Unable to update a CAOSCE question option.'
        )
      } else {
        await api(
          `/api/caosce-questions/${questionId}/options`,
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
          'Unable to add a CAOSCE question option.'
        )
      }
    }
  }

  async function saveQuestion(event) {
    event.preventDefault()

    const validation = validateForm()
    if (validation) {
      setError(validation)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        programmeId: form.programmeId,
        questionText: form.questionText.trim(),
        questionType: 'SingleChoice',
        difficultyLevel: form.difficultyLevel,
        maximumMark: Number(form.maximumMark),
        explanation: form.explanation.trim() || null,
      }

      let questionId = editingQuestion?.id
      let existingOptions = editingQuestion?.options || []

      if (editingQuestion) {
        await api(
          `/api/caosce-questions/${editingQuestion.id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
          'Unable to update CAOSCE question.'
        )
      } else {
        const created = await api(
          '/api/caosce-questions',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
          'Unable to create CAOSCE question.'
        )
        questionId = created.id
        existingOptions = []
      }

      await syncOptions(questionId, existingOptions)

      setShowModal(false)
      setEditingQuestion(null)
      setForm(createEmptyForm())
      setMessage(editingQuestion
        ? 'CAOSCE question updated successfully.'
        : 'CAOSCE question created successfully as Draft.')

      await loadQuestions()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function runAction(question, action, successMessage) {
    if (!window.confirm(`Are you sure you want to ${action.replaceAll('-', ' ')} this CAOSCE question?`)) {
      return
    }

    setWorkingId(question.id)
    setError('')
    setMessage('')

    try {
      await api(
        `/api/caosce-questions/${question.id}/${action}`,
        { method: 'PATCH' },
        'Unable to update CAOSCE question.'
      )
      setMessage(successMessage)
      await loadQuestions()
    } catch (err) {
      setError(err.message)
    } finally {
      setWorkingId(null)
    }
  }

  async function deleteQuestion(question) {
    if (!window.confirm('Delete this unused Draft CAOSCE question permanently?')) {
      return
    }

    setWorkingId(question.id)
    setError('')
    setMessage('')

    try {
      await api(
        `/api/caosce-questions/${question.id}`,
        { method: 'DELETE' },
        'Unable to delete CAOSCE question.'
      )
      setMessage('CAOSCE question deleted successfully.')
      await loadQuestions()
    } catch (err) {
      setError(err.message)
    } finally {
      setWorkingId(null)
    }
  }

  function formatStatus(status) {
    if (!status) return '—'
    return status.replace(/([a-z])([A-Z])/g, '$1 $2')
  }

  function getProgrammeLabel(programmeId) {
    const programme = programmes.find((item) => String(item.id) === String(programmeId))
    return programme
      ? `${programme.name}${programme.code ? ` (${programme.code})` : ''}`
      : 'Programme'
  }

  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">CAOSCE</span>
          <h1>CAOSCE Question Bank</h1>
          <p>
            Manage programme-based CAOSCE SingleChoice questions independently from the CBT question bank.
          </p>
        </div>

        {canManage && (
          <button className="primary-button" type="button" onClick={openCreate}>
            + New CAOSCE Question
          </button>
        )}
      </section>

      {error && <div className="error-banner">{error}</div>}
      {message && <div className="success-banner">{message}</div>}

      {canManage && <CaosceBulkImport token={token} programmes={programmes} onImported={loadPage} />}
      <section className="admin-section-card">
        <div className="admin-section-heading">
          <div>
            <span className="eyebrow">Question Catalogue</span>
            <h2>CAOSCE Questions</h2>
            <p className="section-description">
              CAOSCE questions belong directly to a Programme and are not linked to Courses.
            </p>
          </div>

          <button className="refresh-button" type="button" onClick={loadPage} disabled={loading}>
            ↻ {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="question-filter-grid">
          <div className="question-full-field">
            <label>Programme</label>
            <select value={programmeFilter} onChange={(event) => setProgrammeFilter(event.target.value)}>
              <option value="">All programmes</option>
              {programmes.map((programme) => (
                <option key={programme.id} value={programme.id}>
                  {programme.name}{programme.code ? ` (${programme.code})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="question-full-field">
            <label>Status</label>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="Draft">Draft</option>
              <option value="Approved">Approved</option>
              <option value="Retired">Retired</option>
            </select>
          </div>

          <div className="question-full-field">
            <label>Difficulty</label>
            <select value={difficultyFilter} onChange={(event) => setDifficultyFilter(event.target.value)}>
              <option value="">All difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
              <option value="Difficult">Difficult</option>
            </select>
          </div>

          <div className="question-full-field">
            <label>Search</label>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Question text, programme or status..."
            />
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading CAOSCE question bank...</div>
        ) : filteredQuestions.length === 0 ? (
          <div className="empty-state">
            <h3>No CAOSCE questions found</h3>
            <p>Create a CAOSCE question or change the filters.</p>
          </div>
        ) : (
          <div className="session-table-wrap">
            <table className="session-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Programme</th>
                  <th>Difficulty</th>
                  <th>Mark</th>
                  <th>Options</th>
                  <th>Status</th>
                  <th>Usage</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.map((question) => (
                  <tr key={question.id}>
                    <td>
                      <strong>{question.questionText}</strong>
                      <span className="table-subtext">SingleChoice</span>
                    </td>
                    <td>
                      {question.programmeName || getProgrammeLabel(question.programmeId)}
                      {question.programmeCode && (
                        <span className="table-subtext">{question.programmeCode}</span>
                      )}
                    </td>
                    <td>{question.difficultyLevel || '—'}</td>
                    <td><strong>{question.maximumMark ?? 0}</strong></td>
                    <td>
                      {question.optionCount ?? 0}
                      <span className="table-subtext">
                        {question.correctOptionCount ?? 0} correct
                      </span>
                    </td>
                    <td>
                      <span className={`session-status ${String(question.status || '').toLowerCase()}`}>
                        {formatStatus(question.status)}
                      </span>
                      {question.isActive === false && (
                        <span className="table-subtext">Inactive</span>
                      )}
                    </td>
                    <td>
                      {question.stationUsageCount ?? 0} station(s)
                      <span className="table-subtext">
                        {question.answerCount ?? 0} answer(s)
                      </span>
                    </td>
                    <td>
                      <div className="question-actions">
                        {canManage && question.status === 'Draft' && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => openEdit(question)}
                            disabled={workingId === question.id}
                          >
                            Edit
                          </button>
                        )}

                        {canModerate && question.status === 'Draft' && (
                          <button
                            type="button"
                            className="primary-button compact"
                            onClick={() => runAction(question, 'approve', 'CAOSCE question approved successfully.')}
                            disabled={workingId === question.id}
                          >
                            Approve
                          </button>
                        )}

                        {canModerate && question.status === 'Approved' && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => runAction(question, 'return-to-draft', 'CAOSCE question returned to Draft.')}
                            disabled={workingId === question.id}
                          >
                            Return to Draft
                          </button>
                        )}

                        {canManage && question.status === 'Approved' && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => runAction(question, 'retire', 'CAOSCE question retired successfully.')}
                            disabled={workingId === question.id}
                          >
                            Retire
                          </button>
                        )}

                        {canManage && question.isActive !== false && question.status !== 'Retired' && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => runAction(question, 'deactivate', 'CAOSCE question deactivated successfully.')}
                            disabled={workingId === question.id}
                          >
                            Deactivate
                          </button>
                        )}

                        {canManage && question.isActive === false && question.status !== 'Retired' && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => runAction(question, 'reactivate', 'CAOSCE question reactivated successfully.')}
                            disabled={workingId === question.id}
                          >
                            Reactivate
                          </button>
                        )}

                        {canManage && question.status === 'Draft' && (
                          <button
                            type="button"
                            className="exam-cancel-button"
                            onClick={() => deleteQuestion(question)}
                            disabled={workingId === question.id}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showModal && (
        <div className="modal-backdrop" onMouseDown={() => !saving && setShowModal(false)}>
          <div className="admin-modal wide" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">CAOSCE Question Bank</span>
                <h2>{editingQuestion ? 'Edit CAOSCE Question' : 'Create CAOSCE Question'}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowModal(false)} disabled={saving}>×</button>
            </div>

            <form onSubmit={saveQuestion}>
              <div className="question-form-grid">
                <div className="question-full-field">
                  <label>Programme *</label>
                  <select name="programmeId" value={form.programmeId} onChange={updateForm} required>
                    <option value="">Select programme</option>
                    {programmes.filter((programme) => programme.isActive !== false).map((programme) => (
                      <option key={programme.id} value={programme.id}>
                        {programme.name}{programme.code ? ` (${programme.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="question-full-field">
                  <label>Question *</label>
                  <textarea name="questionText" value={form.questionText} onChange={updateForm} rows="5" required />
                </div>

                <div className="question-full-field">
                  <label>Question Type</label>
                  <input value="SingleChoice" disabled />
                </div>

                <div className="question-full-field">
                  <label>Difficulty *</label>
                  <select name="difficultyLevel" value={form.difficultyLevel} onChange={updateForm}>
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Difficult">Difficult</option>
                  </select>
                </div>

                <div className="question-full-field">
                  <label>Maximum Mark *</label>
                  <input type="number" min="0.01" step="0.01" name="maximumMark" value={form.maximumMark} onChange={updateForm} required />
                </div>

                <div className="question-full-field">
                  <label>Explanation</label>
                  <textarea name="explanation" value={form.explanation} onChange={updateForm} rows="3" />
                </div>
              </div>

              <section className="admin-section-card">
                <div className="admin-section-heading">
                  <div>
                    <span className="eyebrow">Answer Options</span>
                    <h3>SingleChoice Options</h3>
                    <p className="section-description">Exactly one option must be marked correct.</p>
                  </div>
                  <button type="button" className="text-button" onClick={addOption}>+ Add Option</button>
                </div>

                {form.options.map((option, index) => (
                  <div className="question-option-row" key={option.id || `new-${index}`}>
                    <span className="question-option-letter">{String.fromCharCode(65 + index)}</span>
                    <input
                      type="text"
                      value={option.optionText}
                      onChange={(event) => updateOption(index, 'optionText', event.target.value)}
                      placeholder={`Option ${index + 1}`}
                      required
                    />
                    <label className="question-correct-option">
                      <input
                        type="radio"
                        name="correctCaosceOption"
                        checked={option.isCorrect}
                        onChange={() => updateOption(index, 'isCorrect', true)}
                      />
                      Correct
                    </label>
                    {form.options.length > 2 && (
                      <button type="button" className="exam-cancel-button" onClick={() => removeOption(index)}>
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </section>

              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowModal(false)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? 'Saving...' : editingQuestion ? 'Save Changes' : 'Create Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

export default CaosceQuestions
