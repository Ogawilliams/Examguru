import { useEffect, useMemo, useState } from 'react'
import './QuestionImport.css'

const EMPTY_OPTION = (displayOrder) => ({
  optionText: '',
  isCorrect: false,
  displayOrder,
})

function Questions({ token, user }) {
  const [questions, setQuestions] = useState([])
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [changingStatusId, setChangingStatusId] =
    useState(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // =========================================================
  // CREATE / EDIT QUESTION MODAL
  // =========================================================

  const [showQuestionModal, setShowQuestionModal] =
    useState(false)

  const [editingQuestion, setEditingQuestion] =
    useState(null)

  // =========================================================
  // BULK QUESTION IMPORT
  // =========================================================

  const [showImportModal, setShowImportModal] =
    useState(false)

  const [importFile, setImportFile] =
    useState(null)

  const [importing, setImporting] =
    useState(false)

  const [importResult, setImportResult] =
    useState(null)

  // =========================================================
  // FILTERS
  // =========================================================

  const [subjectFilter, setSubjectFilter] =
    useState('')

  const [topicFilter, setTopicFilter] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('')

  // =========================================================
  // FORM
  // =========================================================

  const [form, setForm] =
    useState(createEmptyForm())

  const roles =
    user?.roles || []

  const canManageQuestions =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator') ||
    roles.includes('QuestionManager')

  const canModerateQuestions =
    roles.includes('SuperAdministrator') ||
    roles.includes('Moderator')

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadInitialData()
    }
  }, [token])

  // =========================================================
  // FORM FACTORY
  // =========================================================

  function createEmptyForm() {
    return {
      subjectId: '',
      subjectTopicId: '',
      questionText: '',
      questionType: 'SingleChoice',
      difficultyLevel: 'Moderate',
      maximumMark: '1',
      explanation: '',
      isActive: true,

      options: [
        EMPTY_OPTION(1),
        EMPTY_OPTION(2),
        EMPTY_OPTION(3),
        EMPTY_OPTION(4),
      ],
    }
  }

  // =========================================================
  // API HELPERS
  // =========================================================

  function getHeaders(includeJson = false) {
    const headers = {
      Authorization:
        `Bearer ${token}`,
    }

    if (includeJson) {
      headers['Content-Type'] =
        'application/json'
    }

    return headers
  }

  async function readResponse(response) {
    const contentType =
      response.headers.get(
        'content-type'
      ) || ''

    if (
      contentType.includes(
        'application/json'
      )
    ) {
      return await response.json()
    }

    const text =
      await response.text()

    return text || null
  }

  function getErrorMessage(
    data,
    fallback
  ) {
    if (typeof data === 'string') {
      return data
    }

    if (data?.detail) {
      return `${data?.message || fallback} ${data.detail}`
    }

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  async function request(url) {
    const response =
      await fetch(
        url,
        {
          headers:
            getHeaders(),
        }
      )

    const data =
      await readResponse(
        response
      )

    if (
      response.status === 401
    ) {
      throw new Error(
        'Your session has expired. Please sign in again.'
      )
    }

    if (
      response.status === 403
    ) {
      throw new Error(
        'You do not have permission to access this resource.'
      )
    }

    if (!response.ok) {
      throw new Error(
        getErrorMessage(
          data,
          'Unable to retrieve information.'
        )
      )
    }

    return data
  }

  // =========================================================
  // LOAD DATA
  // =========================================================

  async function loadInitialData() {
    setLoading(true)
    setError('')

    try {
      const [
        questionData,
        subjectData,
      ] =
        await Promise.all([
          request(
            '/api/questions'
          ),

          request(
            '/api/subjects'
          ),
        ])

      setQuestions(
        Array.isArray(
          questionData
        )
          ? questionData
          : []
      )

      setSubjects(
        Array.isArray(
          subjectData
        )
          ? subjectData
          : []
      )
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setLoading(false)
    }
  }

  async function loadQuestions() {
    try {
      const data =
        await request(
          '/api/questions'
        )

      setQuestions(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(
        err.message
      )
    }
  }

  async function loadTopics(
    subjectId
  ) {
    if (!subjectId) {
      setTopics([])
      return []
    }

    try {
      const data =
        await request(
          `/api/topics?subjectId=${encodeURIComponent(
            subjectId
          )}`
        )

      const activeTopics =
        Array.isArray(data)
          ? data.filter(
              (topic) =>
                topic.isActive
            )
          : []

      setTopics(
        activeTopics
      )

      return activeTopics
    } catch (err) {
      setTopics([])

      setError(
        err.message
      )

      return []
    }
  }

  // =========================================================
  // COURSE COMPATIBILITY
  //
  // The backend still stores SubjectTopicId. Topics are hidden
  // from the UI; each Course uses one internal GENERAL topic so
  // questions are managed by Course only.
  // =========================================================

  async function ensureCourseTopic(subjectId) {
    if (!subjectId) return null

    const existing = await loadTopics(subjectId)
    let topic = existing.find(
      (item) =>
        String(item.topicCode || '').toUpperCase() === 'GENERAL'
    ) || existing[0]

    if (topic) return topic

    const response = await fetch('/api/topics', {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        subjectId,
        topicName: 'General',
        topicCode: 'GENERAL',
        description: 'Internal course question grouping',
        displayOrder: 0,
        isActive: true,
      }),
    })

    const data = await readResponse(response)
    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, 'Unable to prepare the selected course.')
      )
    }

    topic = data
    setTopics([topic])
    return topic
  }

  // =========================================================
  // FILTERS
  // =========================================================

  async function changeSubjectFilter(
    event
  ) {
    const value =
      event.target.value

    setSubjectFilter(
      value
    )

    setTopicFilter('')
    setTopics([])
  }

  function clearFilters() {
    setSubjectFilter('')
    setTopicFilter('')
    setStatusFilter('')
    setTopics([])
  }

  const filteredQuestions =
    useMemo(
      () => {
        return questions.filter(
          (question) => {
            if (
              subjectFilter &&
              question.subjectId !==
                subjectFilter
            ) {
              return false
            }

            if (
              statusFilter &&
              question.status !==
                statusFilter
            ) {
              return false
            }

            return true
          }
        )
      },
      [
        questions,
        subjectFilter,
        statusFilter,
      ]
    )

  // =========================================================
  // QUESTION FORM
  // =========================================================

  function updateForm(event) {
    const {
      name,
      value,
      type,
      checked,
    } =
      event.target

    setForm(
      (current) => ({
        ...current,

        [name]:
          type === 'checkbox'
            ? checked
            : value,
      })
    )
  }

  async function changeFormSubject(
    event
  ) {
    const subjectId =
      event.target.value

    setError('')

    if (!subjectId) {
      setTopics([])
      setForm((current) => ({
        ...current,
        subjectId: '',
        subjectTopicId: '',
      }))
      return
    }

    try {
      const topic = await ensureCourseTopic(subjectId)

      setForm((current) => ({
        ...current,
        subjectId,
        subjectTopicId: topic?.id || '',
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  function changeQuestionType(
    event
  ) {
    const questionType =
      event.target.value

    setForm(
      (current) => {
        let options =
          current.options

        if (
          questionType ===
          'SingleChoice'
        ) {
          let correctFound =
            false

          options =
            current.options.map(
              (option) => {
                if (
                  option.isCorrect &&
                  !correctFound
                ) {
                  correctFound =
                    true

                  return option
                }

                return {
                  ...option,
                  isCorrect:
                    false,
                }
              }
            )
        }

        return {
          ...current,
          questionType,
          options,
        }
      }
    )
  }

  function updateOption(
    index,
    field,
    value
  ) {
    setForm(
      (current) => ({
        ...current,

        options:
          current.options.map(
            (
              option,
              optionIndex
            ) => {
              if (
                optionIndex !==
                index
              ) {
                if (
                  field ===
                    'isCorrect' &&
                  current.questionType ===
                    'SingleChoice' &&
                  value
                ) {
                  return {
                    ...option,
                    isCorrect:
                      false,
                  }
                }

                return option
              }

              return {
                ...option,
                [field]:
                  value,
              }
            }
          ),
      })
    )
  }

  function addOption() {
    setForm(
      (current) => ({
        ...current,

        options: [
          ...current.options,

          EMPTY_OPTION(
            current.options.length +
              1
          ),
        ],
      })
    )
  }

  function removeOption(
    index
  ) {
    setForm(
      (current) => {
        if (
          current.options.length <=
          2
        ) {
          return current
        }

        const options =
          current.options
            .filter(
              (
                _,
                optionIndex
              ) =>
                optionIndex !==
                index
            )
            .map(
              (
                option,
                optionIndex
              ) => ({
                ...option,

                displayOrder:
                  optionIndex +
                  1,
              })
            )

        return {
          ...current,
          options,
        }
      }
    )
  }

  function openCreateModal() {
    setEditingQuestion(
      null
    )

    setForm(
      createEmptyForm()
    )

    setTopics([])
    setError('')
    setMessage('')

    setShowQuestionModal(
      true
    )
  }

  async function openEditModal(
    question
  ) {
    setError('')
    setMessage('')

    try {
      const data =
        await request(
          `/api/questions/${question.id}`
        )

      await loadTopics(
        data.subjectId
      )

      setEditingQuestion(
        data
      )

      setForm({
        subjectId:
          data.subjectId ||
          '',

        subjectTopicId:
          data.subjectTopicId ||
          '',

        questionText:
          data.questionText ||
          '',

        questionType:
          data.questionType ||
          'SingleChoice',

        difficultyLevel:
          data.difficultyLevel ||
          'Moderate',

        maximumMark:
          String(
            data.maximumMark ??
              1
          ),

        explanation:
          data.explanation ||
          '',

        isActive:
          data.isActive !==
          false,

        options:
          Array.isArray(
            data.options
          )
            ? data.options.map(
                (
                  option,
                  index
                ) => ({
                  optionText:
                    option.optionText ||
                    '',

                  isCorrect:
                    Boolean(
                      option.isCorrect
                    ),

                  displayOrder:
                    index + 1,
                })
              )
            : [
                EMPTY_OPTION(
                  1
                ),

                EMPTY_OPTION(
                  2
                ),
              ],
      })

      setShowQuestionModal(
        true
      )
    } catch (err) {
      setError(
        err.message
      )
    }
  }

  function closeQuestionModal() {
    if (saving) {
      return
    }

    setShowQuestionModal(
      false
    )

    setEditingQuestion(
      null
    )

    setForm(
      createEmptyForm()
    )

    setTopics([])
  }

  // =========================================================
  // BULK IMPORT MODAL
  // =========================================================

  function openImportModal() {
    setImportFile(null)
    setImportResult(null)
    setError('')
    setMessage('')

    setShowImportModal(
      true
    )
  }

  function closeImportModal() {
    if (importing) {
      return
    }

    setShowImportModal(
      false
    )

    setImportFile(null)
    setImportResult(null)
  }

  function selectImportFile(
    event
  ) {
    const file =
      event.target
        .files?.[0] ||
      null

    setImportResult(null)
    setError('')

    if (!file) {
      setImportFile(null)
      return
    }

    const extension =
      file.name
        .split('.')
        .pop()
        ?.toLowerCase()

    if (
      extension !==
        'xlsx' &&
      extension !==
        'csv'
    ) {
      event.target.value =
        ''

      setImportFile(
        null
      )

      setError(
        'Select a valid Excel (.xlsx) or CSV (.csv) question import file.'
      )

      return
    }

    setImportFile(
      file
    )
  }

  // =========================================================
  // BULK IMPORT QUESTIONS
  // =========================================================

  async function importQuestions(
    event
  ) {
    event.preventDefault()

    if (!importFile) {
      setError(
        'Select a question import file.'
      )

      return
    }

    setImporting(true)
    setError('')
    setMessage('')
    setImportResult(null)

    try {
      const formData =
        new FormData()

      formData.append(
        'file',
        importFile
      )

      const response =
        await fetch(
          '/api/questions/import',
          {
            method:
              'POST',

            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            body:
              formData,
          }
        )

      const data =
        await readResponse(
          response
        )

      if (
        response.status ===
        401
      ) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (
        response.status ===
        403
      ) {
        throw new Error(
          'You do not have permission to import questions.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to import questions.'
          )
        )
      }

      setImportResult(
        data
      )

      const imported =
        Number(
          data?.imported ??
            0
        )

      const rejected =
        Number(
          data?.rejected ??
            0
        )

      setMessage(
        rejected > 0
          ? `Question import completed. ${imported} imported and ${rejected} rejected.`
          : `Question import completed successfully. ${imported} question(s) imported as Draft.`
      )

      await loadQuestions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setImporting(
        false
      )
    }
  }

  // =========================================================
  // VALIDATION
  // =========================================================

  function validateQuestion() {
    if (!form.subjectId) {
      return 'Select a course.'
    }

    if (
      !form.questionText
        .trim()
    ) {
      return 'Question text is required.'
    }

    const maximumMark =
      Number(
        form.maximumMark
      )

    if (
      Number.isNaN(
        maximumMark
      ) ||
      maximumMark <= 0
    ) {
      return 'Maximum mark must be greater than zero.'
    }

    if (
      form.options.length <
      2
    ) {
      return 'A question must have at least two answer options.'
    }

    if (
      form.options.some(
        (option) =>
          !option.optionText
            .trim()
      )
    ) {
      return 'Every answer option must contain text.'
    }

    const correctCount =
      form.options.filter(
        (option) =>
          option.isCorrect
      ).length

    if (
      form.questionType ===
        'SingleChoice' &&
      correctCount !== 1
    ) {
      return 'Select exactly one correct answer for a single-choice question.'
    }

    if (
      form.questionType ===
        'MultipleResponse' &&
      correctCount < 2
    ) {
      return 'Select at least two correct answers for a multiple-response question.'
    }

    return null
  }

  // =========================================================
  // SAVE QUESTION
  // =========================================================

  async function saveQuestion(
    event
  ) {
    event.preventDefault()

    const validationError =
      validateQuestion()

    if (validationError) {
      setError(
        validationError
      )

      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      let subjectTopicId = form.subjectTopicId

      if (!subjectTopicId) {
        const topic = await ensureCourseTopic(form.subjectId)
        subjectTopicId = topic?.id || ''
      }

      if (!subjectTopicId) {
        throw new Error('Unable to prepare the selected course.')
      }

      const payload = {
        subjectId:
          form.subjectId,

        subjectTopicId,

        questionText:
          form.questionText
            .trim(),

        questionType:
          form.questionType,

        difficultyLevel:
          form.difficultyLevel,

        maximumMark:
          Number(
            form.maximumMark
          ),

        explanation:
          form.explanation
            .trim() ||
          null,

        options:
          form.options.map(
            (
              option,
              index
            ) => ({
              optionText:
                option.optionText
                  .trim(),

              isCorrect:
                option.isCorrect,

              displayOrder:
                index + 1,
            })
          ),
      }

      if (
        editingQuestion
      ) {
        payload.isActive =
          form.isActive
      }

      const url =
        editingQuestion
          ? `/api/questions/${editingQuestion.id}`
          : '/api/questions'

      const response =
        await fetch(
          url,
          {
            method:
              editingQuestion
                ? 'PUT'
                : 'POST',

            headers:
              getHeaders(
                true
              ),

            body:
              JSON.stringify(
                payload
              ),
          }
        )

      const data =
        await readResponse(
          response
        )

      if (
        response.status ===
        401
      ) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (
        response.status ===
        403
      ) {
        throw new Error(
          'You do not have permission to save questions.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save question.'
          )
        )
      }

      setShowQuestionModal(
        false
      )

      const wasEditing =
        Boolean(
          editingQuestion
        )

      setEditingQuestion(
        null
      )

      setForm(
        createEmptyForm()
      )

      setTopics([])

      setMessage(
        wasEditing
          ? 'Question updated successfully.'
          : 'Question created successfully.'
      )

      await loadQuestions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // STATUS WORKFLOW
  // =========================================================

  async function changeQuestionStatus(
    question,
    status
  ) {
    const statusLabels = {
      SubmittedForReview:
        'submit this question for review',

      Approved:
        'approve this question',

      ReturnedForCorrection:
        'return this question for correction',

      Rejected:
        'reject this question',

      Retired:
        'retire this question',
    }

    const description =
      statusLabels[
        status
      ] ||
      'change this question'

    if (
      !window.confirm(
        `Are you sure you want to ${description}?`
      )
    ) {
      return
    }

    setChangingStatusId(
      question.id
    )

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/questions/${question.id}/status`,
          {
            method:
              'PATCH',

            headers:
              getHeaders(
                true
              ),

            body:
              JSON.stringify({
                status,
              }),
          }
        )

      const data =
        await readResponse(
          response
        )

      if (
        response.status ===
        401
      ) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (
        response.status ===
        403
      ) {
        throw new Error(
          'You do not have permission to perform this question workflow action.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change question status.'
          )
        )
      }

      setMessage(
        `Question status changed to ${formatStatus(
          data.status ||
            status
        )}.`
      )

      await loadQuestions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setChangingStatusId(
        null
      )
    }
  }

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function getSubjectName(
    subjectId
  ) {
    const subject =
      subjects.find(
        (item) =>
          item.id ===
          subjectId
      )

    return (
      subject?.name ||
      '—'
    )
  }

  function formatStatus(
    status
  ) {
    const values = {
      Draft:
        'Draft',

      SubmittedForReview:
        'Submitted for Review',

      ReturnedForCorrection:
        'Returned for Correction',

      Approved:
        'Approved',

      Rejected:
        'Rejected',

      Retired:
        'Retired',
    }

    return (
      values[status] ||
      status ||
      'Unknown'
    )
  }

  function getStatusClass(
    status
  ) {
    switch (status) {
      case 'Approved':
        return 'approved'

      case 'SubmittedForReview':
        return 'review'

      case 'ReturnedForCorrection':
        return 'correction'

      case 'Rejected':
        return 'rejected'

      case 'Retired':
        return 'retired'

      default:
        return 'draft'
    }
  }

  function truncate(
    value,
    length = 90
  ) {
    if (!value) {
      return '—'
    }

    if (
      value.length <=
      length
    ) {
      return value
    }

    return `${value.slice(
      0,
      length
    )}…`
  }

  function canEdit(
    question
  ) {
    if (
      !canManageQuestions
    ) {
      return false
    }

    return (
      question.status ===
        'Draft' ||
      question.status ===
        'ReturnedForCorrection'
    )
  }

  // =========================================================
  // STATISTICS
  // =========================================================

  const draftCount =
    useMemo(
      () =>
        questions.filter(
          (question) =>
            question.status ===
              'Draft' ||
            question.status ===
              'ReturnedForCorrection'
        ).length,
      [questions]
    )

  const reviewCount =
    useMemo(
      () =>
        questions.filter(
          (question) =>
            question.status ===
            'SubmittedForReview'
        ).length,
      [questions]
    )

  const approvedCount =
    useMemo(
      () =>
        questions.filter(
          (question) =>
            question.status ===
            'Approved'
        ).length,
      [questions]
    )

  // =========================================================
  // QUESTION ACTIONS
  // =========================================================

  function QuestionActions({
    question,
  }) {
    const busy =
      changingStatusId ===
      question.id

    return (
      <div className="question-actions">
        {canEdit(
          question
        ) && (
          <button
            type="button"
            className="table-action-button"
            onClick={() =>
              openEditModal(
                question
              )
            }
            disabled={busy}
          >
            Edit
          </button>
        )}

        {canManageQuestions &&
          (
            question.status ===
              'Draft' ||
            question.status ===
              'ReturnedForCorrection'
          ) && (
            <button
              type="button"
              className="table-action-button primary"
              onClick={() =>
                changeQuestionStatus(
                  question,
                  'SubmittedForReview'
                )
              }
              disabled={busy}
            >
              Submit
            </button>
          )}

        {canModerateQuestions &&
          question.status ===
            'SubmittedForReview' && (
            <>
              <button
                type="button"
                className="table-action-button approve"
                onClick={() =>
                  changeQuestionStatus(
                    question,
                    'Approved'
                  )
                }
                disabled={busy}
              >
                Approve
              </button>

              <button
                type="button"
                className="table-action-button"
                onClick={() =>
                  changeQuestionStatus(
                    question,
                    'ReturnedForCorrection'
                  )
                }
                disabled={busy}
              >
                Return
              </button>

              <button
                type="button"
                className="table-action-button danger"
                onClick={() =>
                  changeQuestionStatus(
                    question,
                    'Rejected'
                  )
                }
                disabled={busy}
              >
                Reject
              </button>
            </>
          )}

        {canModerateQuestions &&
          question.status ===
            'Approved' && (
            <button
              type="button"
              className="table-action-button"
              onClick={() =>
                changeQuestionStatus(
                  question,
                  'Retired'
                )
              }
              disabled={busy}
            >
              Retire
            </button>
          )}
      </div>
    )
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="questions-page">
      <section className="questions-hero">
        <div>
          <span className="eyebrow">
            Question Bank
          </span>

          <h1>
            Question Management
          </h1>

          <p>
            Create, import, review and
            approve examination questions
            and answer options.
          </p>
        </div>

        <div className="question-header-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={
              loadInitialData
            }
            disabled={loading}
          >
            {loading
              ? 'Refreshing...'
              : 'Refresh'}
          </button>

          {canManageQuestions && (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={
                  openImportModal
                }
              >
                Import Questions
              </button>

              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateModal
                }
              >
                + Create Question
              </button>
            </>
          )}
        </div>
      </section>

      {message && (
        <div className="alert success">
          {message}
        </div>
      )}

      {error && (
        <div className="alert error">
          {error}
        </div>
      )}

      <section className="admin-stats-grid">
        <article className="admin-stat-card">
          <div className="stat-icon blue">
            ?
          </div>

          <div>
            <span>
              Total Questions
            </span>

            <strong>
              {questions.length}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon purple">
            ✎
          </div>

          <div>
            <span>
              Draft / Correction
            </span>

            <strong>
              {draftCount}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon red">
            ◷
          </div>

          <div>
            <span>
              Awaiting Review
            </span>

            <strong>
              {reviewCount}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon green">
            ✓
          </div>

          <div>
            <span>
              Approved
            </span>

            <strong>
              {approvedCount}
            </strong>
          </div>
        </article>
      </section>

      <section className="admin-section-card">
        <div className="admin-section-heading question-bank-heading">
          <div>
            <span className="eyebrow">
              Question Catalogue
            </span>

            <h2>
              Question bank
            </h2>
          </div>
        </div>

        <div className="question-filters">
          <select
            value={
              subjectFilter
            }
            onChange={
              changeSubjectFilter
            }
          >
            <option value="">
              All courses
            </option>

            {subjects.map(
              (subject) => (
                <option
                  key={
                    subject.id
                  }
                  value={
                    subject.id
                  }
                >
                  {
                    subject.name
                  }
                </option>
              )
            )}
          </select>


          <select
            value={
              statusFilter
            }
            onChange={(
              event
            ) =>
              setStatusFilter(
                event.target
                  .value
              )
            }
          >
            <option value="">
              All statuses
            </option>

            <option value="Draft">
              Draft
            </option>

            <option value="SubmittedForReview">
              Submitted for Review
            </option>

            <option value="ReturnedForCorrection">
              Returned for Correction
            </option>

            <option value="Approved">
              Approved
            </option>

            <option value="Rejected">
              Rejected
            </option>

            <option value="Retired">
              Retired
            </option>
          </select>

          <button
            type="button"
            className="text-button"
            onClick={
              clearFilters
            }
          >
            Clear filters
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            Loading question bank...
          </div>
        ) : filteredQuestions.length ===
          0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              ?
            </div>

            <h3>
              No questions found
            </h3>

            <p>
              Create or import a
              question, or change the
              current filters.
            </p>
          </div>
        ) : (
          <div className="session-table-wrap">
            <table className="session-table question-table">
              <thead>
                <tr>
                  <th>
                    Question
                  </th>

                  <th>
                    Course
                  </th>

                  <th>
                    Type
                  </th>

                  <th>
                    Difficulty
                  </th>

                  <th>
                    Mark
                  </th>

                  <th>
                    Status
                  </th>

                  <th>
                    Options
                  </th>

                  <th>
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredQuestions.map(
                  (
                    question
                  ) => (
                    <tr
                      key={
                        question.id
                      }
                    >
                      <td>
                        <div className="question-text-cell">
                          <strong>
                            {truncate(
                              question.questionText
                            )}
                          </strong>

                          <span className="table-subtext">
                            {question.explanation
                              ? truncate(
                                  question.explanation,
                                  55
                                )
                              : 'No explanation'}
                          </span>
                        </div>
                      </td>

                      <td>
                        {getSubjectName(
                          question.subjectId
                        )}
                      </td>

                      <td>
                        {question.questionType ===
                        'MultipleResponse'
                          ? 'Multiple Response'
                          : 'Single Choice'}
                      </td>

                      <td>
                        <span className="difficulty-badge">
                          {
                            question.difficultyLevel
                          }
                        </span>
                      </td>

                      <td>
                        {
                          question.maximumMark
                        }
                      </td>

                      <td>
                        <span
                          className={`question-status ${getStatusClass(
                            question.status
                          )}`}
                        >
                          {formatStatus(
                            question.status
                          )}
                        </span>
                      </td>

                      <td>
                        {question
                          .options
                          ?.length ??
                          0}
                      </td>

                      <td>
                        <QuestionActions
                          question={
                            question
                          }
                        />
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =====================================================
          CREATE / EDIT QUESTION MODAL
          ===================================================== */}

      {showQuestionModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  {editingQuestion
                    ? 'Edit Question'
                    : 'New Question'}
                </span>

                <h2>
                  {editingQuestion
                    ? 'Update Question'
                    : 'Create Question'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeQuestionModal
                }
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveQuestion
              }
            >
              <div className="question-form-grid">
                <div>
                  <label>
                    Course *
                  </label>

                  <select
                    name="subjectId"
                    value={
                      form.subjectId
                    }
                    onChange={
                      changeFormSubject
                    }
                    required
                  >
                    <option value="">
                      Select course
                    </option>

                    {subjects
                      .filter(
                        (
                          subject
                        ) =>
                          subject.isActive !==
                          false
                      )
                      .map(
                        (
                          subject
                        ) => (
                          <option
                            key={
                              subject.id
                            }
                            value={
                              subject.id
                            }
                          >
                            {
                              subject.name
                            }
                          </option>
                        )
                      )}
                  </select>
                </div>


                <div>
                  <label>
                    Question Type *
                  </label>

                  <select
                    name="questionType"
                    value={
                      form.questionType
                    }
                    onChange={
                      changeQuestionType
                    }
                  >
                    <option value="SingleChoice">
                      Single Choice
                    </option>

                    <option value="MultipleResponse">
                      Multiple Response
                    </option>
                  </select>
                </div>

                <div>
                  <label>
                    Difficulty *
                  </label>

                  <select
                    name="difficultyLevel"
                    value={
                      form.difficultyLevel
                    }
                    onChange={
                      updateForm
                    }
                  >
                    <option value="Easy">
                      Easy
                    </option>

                    <option value="Moderate">
                      Moderate
                    </option>

                    <option value="Difficult">
                      Difficult
                    </option>
                  </select>
                </div>

                <div>
                  <label>
                    Maximum Mark *
                  </label>

                  <input
                    type="number"
                    name="maximumMark"
                    value={
                      form.maximumMark
                    }
                    onChange={
                      updateForm
                    }
                    min="0.01"
                    step="0.01"
                    required
                  />
                </div>

                {editingQuestion && (
                  <div className="question-active-field">
                    <label>
                      Question Active
                    </label>

                    <label className="checkbox-line">
                      <input
                        type="checkbox"
                        name="isActive"
                        checked={
                          form.isActive
                        }
                        onChange={
                          updateForm
                        }
                      />

                      <span>
                        Active
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <div className="question-full-field">
                <label>
                  Question Text *
                </label>

                <textarea
                  name="questionText"
                  value={
                    form.questionText
                  }
                  onChange={
                    updateForm
                  }
                  rows="4"
                  placeholder="Enter the examination question..."
                  required
                />
              </div>

              <div className="question-options-section">
                <div className="question-options-heading">
                  <div>
                    <span className="eyebrow">
                      Answer Options
                    </span>

                    <h3>
                      Configure answers
                    </h3>

                    <p>
                      {form.questionType ===
                      'SingleChoice'
                        ? 'Select exactly one correct answer.'
                        : 'Select at least two correct answers.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      addOption
                    }
                  >
                    + Add Option
                  </button>
                </div>

                <div className="question-options-list">
                  {form.options.map(
                    (
                      option,
                      index
                    ) => (
                      <div
                        className="question-option-row"
                        key={
                          index
                        }
                      >
                        <div className="option-letter">
                          {String.fromCharCode(
                            65 +
                              index
                          )}
                        </div>

                        <input
                          type="text"
                          value={
                            option.optionText
                          }
                          onChange={(
                            event
                          ) =>
                            updateOption(
                              index,
                              'optionText',
                              event
                                .target
                                .value
                            )
                          }
                          placeholder={`Answer option ${
                            index +
                            1
                          }`}
                          required
                        />

                        <label className="correct-option-control">
                          <input
                            type={
                              form.questionType ===
                              'SingleChoice'
                                ? 'radio'
                                : 'checkbox'
                            }
                            name={
                              form.questionType ===
                              'SingleChoice'
                                ? 'correctAnswer'
                                : undefined
                            }
                            checked={
                              option.isCorrect
                            }
                            onChange={(
                              event
                            ) =>
                              updateOption(
                                index,
                                'isCorrect',
                                event
                                  .target
                                  .checked
                              )
                            }
                          />

                          <span>
                            Correct
                          </span>
                        </label>

                        <button
                          type="button"
                          className="remove-option-button"
                          onClick={() =>
                            removeOption(
                              index
                            )
                          }
                          disabled={
                            form
                              .options
                              .length <=
                            2
                          }
                          title="Remove option"
                        >
                          ×
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="question-full-field">
                <label>
                  Answer Explanation
                </label>

                <textarea
                  name="explanation"
                  value={
                    form.explanation
                  }
                  onChange={
                    updateForm
                  }
                  rows="3"
                  placeholder="Optional explanation for the correct answer..."
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeQuestionModal
                  }
                  disabled={
                    saving
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={
                    saving
                  }
                >
                  {saving
                    ? 'Saving...'
                    : editingQuestion
                      ? 'Update Question'
                      : 'Create Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          BULK QUESTION IMPORT MODAL
          ===================================================== */}

      {showImportModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-import-modal" role="dialog" aria-modal="true" aria-labelledby="question-import-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Bulk Question Import
                </span>

                <h2 id="question-import-title">
                  Import Questions
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                aria-label="Close question import"
                onClick={
                  closeImportModal
                }
                disabled={
                  importing
                }
              >
                ×
              </button>
            </div>

            <div className="candidate-password-note">
              Import questions using
              Excel (.xlsx) or CSV
              (.csv). Valid questions
              will be created as Draft
              and must still pass through
              the normal review and
              approval workflow.
            </div>

            <div className="question-import-template">
              <div className="question-template-heading">
                <div><h3>1. Download and fill the sample</h3><p>Two example rows show single-choice and multiple-response questions.</p></div>
                <a className="question-sample-download" href="/templates/question-import-sample.csv" download="question-import-sample.csv">Download sample CSV</a>
              </div>
              <p>Replace the example questions and codes with your own. Keep these required headings:</p>

              <div className="import-column-list">
                <span>
                  Subject Code
                </span>

                <span>
                  Topic Code
                </span>
                <span>
                  Question Text
                </span>

                <span>
                  Question Type
                </span>

                <span>
                  Difficulty Level
                </span>

                <span>
                  Maximum Mark
                </span>

                <span>
                  Option A
                </span>

                <span>
                  Option B
                </span>

                <span>
                  Correct Answer
                </span>
              </div>

              <p className="table-subtext">
                Subject Code means your course code. Replace YOUR_COURSE_CODE with an active course code and YOUR_TOPIC_CODE with an active topic code belonging to that course. Use GENERAL only if that topic already exists for the course.
              </p>

              <p className="table-subtext">
                Optional columns:
                Option C, Option D,
                Option E, Option F,
                Option G, Option H and
                Explanation.
              </p>

              <p className="table-subtext">Question Type: SingleChoice or MultipleResponse. Difficulty Level: Easy, Moderate or Difficult. Maximum Mark must be greater than zero.</p>
              <p className="table-subtext">
                Single Choice example:
                Correct Answer = A.
                Multiple Response
                example: Correct Answer
                = A,C,D.
              </p>
            </div>

            <form
              onSubmit={
                importQuestions
              }
            >
              <h3>2. Upload your completed file</h3>
              <label htmlFor="question-import-file">
                Question Import File *
              </label>

              <input
                id="question-import-file"
                type="file"
                accept=".xlsx,.csv"
                onChange={
                  selectImportFile
                }
                disabled={
                  importing
                }
                required
              />

              {importFile && (
                <div className="candidate-password-note">
                  Selected file:{' '}
                  <strong>
                    {
                      importFile.name
                    }
                  </strong>
                </div>
              )}

              {importResult && (
                <div className="question-import-result">
                  <div className="admin-stats-grid">
                    <article className="admin-stat-card">
                      <div>
                        <span>
                          Total Rows
                        </span>

                        <strong>
                          {importResult.totalRows ??
                            0}
                        </strong>
                      </div>
                    </article>

                    <article className="admin-stat-card">
                      <div>
                        <span>
                          Imported
                        </span>

                        <strong>
                          {importResult.imported ??
                            0}
                        </strong>
                      </div>
                    </article>

                    <article className="admin-stat-card">
                      <div>
                        <span>
                          Rejected
                        </span>

                        <strong>
                          {importResult.rejected ??
                            0}
                        </strong>
                      </div>
                    </article>
                  </div>

                  {Array.isArray(
                    importResult.rejectedRows
                  ) &&
                    importResult
                      .rejectedRows
                      .length >
                      0 && (
                      <div className="import-rejected-section">
                        <h3>
                          Rejected Rows
                        </h3>

                        <div className="session-table-wrap">
                          <table className="session-table">
                            <thead>
                              <tr>
                                <th>
                                  Row
                                </th>

                                <th>
                                  Course
                                </th>


                                <th>
                                  Question
                                </th>

                                <th>
                                  Reason
                                </th>
                              </tr>
                            </thead>

                            <tbody>
                              {importResult.rejectedRows.map(
                                (
                                  row,
                                  index
                                ) => (
                                  <tr
                                    key={`${row.rowNumber}-${index}`}
                                  >
                                    <td>
                                      {
                                        row.rowNumber
                                      }
                                    </td>

                                    <td>
                                      {row.subjectCode ||
                                        '—'}
                                    </td>


                                    <td>
                                      {truncate(
                                        row.questionText,
                                        60
                                      )}
                                    </td>

                                    <td>
                                      {Array.isArray(
                                        row.errors
                                      )
                                        ? row.errors.join(
                                            ' '
                                          )
                                        : 'Rejected'}
                                    </td>
                                  </tr>
                                )
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeImportModal
                  }
                  disabled={
                    importing
                  }
                >
                  {importResult
                    ? 'Close'
                    : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={
                    importing ||
                    !importFile
                  }
                >
                  {importing
                    ? 'Importing...'
                    : 'Import Questions'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Questions