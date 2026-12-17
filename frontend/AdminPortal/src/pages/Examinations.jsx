import ExamPauseButton from '../ExamPauseButton'
import { useEffect, useMemo, useState } from 'react'

function Examinations({ token, user }) {
  const [examinations, setExaminations] = useState([])
  const [periods, setPeriods] = useState([])
  const [subjects, setSubjects] = useState([])

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // =========================================================
  // CREATE EXAMINATION
  // =========================================================

  const [showCreateModal, setShowCreateModal] =
    useState(false)

  const [form, setForm] = useState({
    examinationPeriodId: '',
    subjectId: '',
    name: '',
    code: '',
    durationMinutes: 60,
    totalQuestions: 50,
    passMarkPercentage: 50,
    randomizeQuestions: true,
    randomizeOptions: true,
  })

  // =========================================================
  // CANDIDATE ALLOCATION
  // =========================================================

  const [showAssignmentModal, setShowAssignmentModal] =
    useState(false)

  const [assignmentExamination, setAssignmentExamination] =
    useState(null)

  const [candidates, setCandidates] =
    useState([])

  const [existingAllocations, setExistingAllocations] =
    useState([])

  const [selectedCandidateIds, setSelectedCandidateIds] =
    useState([])

  const [assignmentLoading, setAssignmentLoading] =
    useState(false)

  const [assigning, setAssigning] =
    useState(false)

  const [candidateSearch, setCandidateSearch] =
    useState('')

  const [resettingSessionId, setResettingSessionId] =
    useState(null)

  const [resettingAll, setResettingAll] =
    useState(false)

  const roles = user?.roles || []

  const canManage =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadPage()
    }
  }, [token])

  // =========================================================
  // RESPONSE HELPERS
  // =========================================================

  async function readResponse(response) {
    const contentType =
      response.headers.get('content-type') || ''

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
    if (
      typeof data === 'string'
    ) {
      return data
    }

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  function getHeaders(
    includeJson = false
  ) {
    const headers = {
      Authorization: `Bearer ${token}`,
    }

    if (includeJson) {
      headers['Content-Type'] =
        'application/json'
    }

    return headers
  }

  // =========================================================
  // LOAD PAGE
  // =========================================================

  async function loadPage() {
    setLoading(true)
    setError('')

    try {
      const [
        examResponse,
        periodResponse,
        subjectResponse,
      ] =
        await Promise.all([
          fetch(
            '/api/examinations',
            {
              headers:
                getHeaders(),
            }
          ),

          fetch(
            '/api/examination-periods',
            {
              headers:
                getHeaders(),
            }
          ),

          fetch(
            '/api/subjects',
            {
              headers:
                getHeaders(),
            }
          ),
        ])

      if (
        examResponse.status === 401 ||
        periodResponse.status === 401 ||
        subjectResponse.status === 401
      ) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      const examData =
        await readResponse(
          examResponse
        )

      const periodData =
        await readResponse(
          periodResponse
        )

      const subjectData =
        await readResponse(
          subjectResponse
        )

      if (!examResponse.ok) {
        throw new Error(
          getErrorMessage(
            examData,
            'Unable to load examinations.'
          )
        )
      }

      if (!periodResponse.ok) {
        throw new Error(
          getErrorMessage(
            periodData,
            'Unable to load examination periods.'
          )
        )
      }

      if (!subjectResponse.ok) {
        throw new Error(
          getErrorMessage(
            subjectData,
            'Unable to load subjects.'
          )
        )
      }

      setExaminations(
        Array.isArray(
          examData
        )
          ? examData
          : []
      )

      setPeriods(
        Array.isArray(
          periodData
        )
          ? periodData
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

  // =========================================================
  // ACTIVE SUBJECTS
  // =========================================================

  const activeSubjects =
    useMemo(
      () =>
        subjects.filter(
          (subject) =>
            subject.isActive !==
            false
        ),
      [subjects]
    )

  // =========================================================
  // CREATE EXAMINATION MODAL
  // =========================================================

  function openCreateModal() {
    setError('')
    setMessage('')

    setForm({
      examinationPeriodId: '',
      subjectId: '',
      name: '',
      code: '',
      durationMinutes: 60,
      totalQuestions: 50,
      passMarkPercentage: 50,
      randomizeQuestions: true,
      randomizeOptions: true,
    })

    setShowCreateModal(
      true
    )
  }

  function closeCreateModal() {
    if (saving) {
      return
    }

    setShowCreateModal(
      false
    )
  }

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

  // =========================================================
  // CREATE EXAMINATION
  // =========================================================

  async function createExamination(
    event
  ) {
    event.preventDefault()

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          '/api/examinations',
          {
            method:
              'POST',

            headers:
              getHeaders(
                true
              ),

            body:
              JSON.stringify({
                examinationPeriodId:
                  form.examinationPeriodId,

                subjectId:
                  form.subjectId,

                name:
                  form.name.trim(),

                code:
                  form.code.trim(),

                durationMinutes:
                  Number(
                    form.durationMinutes
                  ),

                totalQuestions:
                  Number(
                    form.totalQuestions
                  ),

                passMarkPercentage:
                  Number(
                    form.passMarkPercentage
                  ),

                randomizeQuestions:
                  form.randomizeQuestions,

                randomizeOptions:
                  form.randomizeOptions,
              }),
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
          'You do not have permission to create examinations.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to create examination.'
          )
        )
      }

      setShowCreateModal(
        false
      )

      setMessage(
        'Examination created successfully.'
      )

      await loadPage()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // CHANGE EXAMINATION STATUS
  // =========================================================

  async function changeStatus(
    examination,
    newStatus
  ) {
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/examinations/${examination.id}/status`,
          {
            method:
              'PATCH',

            headers:
              getHeaders(
                true
              ),

            body:
              JSON.stringify({
                status:
                  newStatus,
              }),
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
          'You do not have permission to change examination status.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change examination status.'
          )
        )
      }

      setMessage(
        `${examination.name} changed to ${newStatus}.`
      )

      await loadPage()
    } catch (err) {
      setError(
        err.message
      )
    }
  }

  function getNextStatus(
    status
  ) {
    switch (status) {
      case 'Draft':
        return 'Published'

      case 'Published':
        return 'Active'

      case 'Active':
        return 'Completed'

      default:
        return null
    }
  }

  // =========================================================
  // OPEN CANDIDATE ASSIGNMENT
  // =========================================================

  async function openAssignmentModal(
    examination
  ) {
    if (!canManage) {
      return
    }

    setAssignmentExamination(
      examination
    )

    setCandidates([])
    setExistingAllocations([])
    setSelectedCandidateIds([])
    setCandidateSearch('')

    setError('')
    setMessage('')

    setShowAssignmentModal(
      true
    )

    setAssignmentLoading(
      true
    )

    try {
      const [
        candidatesResponse,
        allocationsResponse,
      ] =
        await Promise.all([
          fetch(
            '/api/candidates',
            {
              headers:
                getHeaders(),
            }
          ),

          fetch(
            `/api/examination-candidates?examinationId=${encodeURIComponent(
              examination.id
            )}`,
            {
              headers:
                getHeaders(),
            }
          ),
        ])

      if (
        candidatesResponse.status ===
          401 ||
        allocationsResponse.status ===
          401
      ) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (
        candidatesResponse.status ===
          403 ||
        allocationsResponse.status ===
          403
      ) {
        throw new Error(
          'You do not have permission to manage examination allocations.'
        )
      }

      const candidateData =
        await readResponse(
          candidatesResponse
        )

      const allocationData =
        await readResponse(
          allocationsResponse
        )

      if (
        !candidatesResponse.ok
      ) {
        throw new Error(
          getErrorMessage(
            candidateData,
            'Unable to load candidates.'
          )
        )
      }

      if (
        !allocationsResponse.ok
      ) {
        throw new Error(
          getErrorMessage(
            allocationData,
            'Unable to load examination allocations.'
          )
        )
      }

      setCandidates(
        Array.isArray(
          candidateData
        )
          ? candidateData
          : []
      )

      setExistingAllocations(
        Array.isArray(
          allocationData
        )
          ? allocationData
          : []
      )
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setAssignmentLoading(
        false
      )
    }
  }

  async function resetCandidateExamination(
    allocation
  ) {
    const sessionId =
      allocation?.session?.sessionId

    if (!sessionId) {
      setError(
        'This candidate has not started the examination yet, so there is no session to reset.'
      )
      return
    }

    const reason = window.prompt(
      `Reason for resetting ${allocation.candidateName || 'this candidate'}?`
    )

    if (!reason?.trim()) {
      return
    }

    const confirmed = window.confirm(
      `Reset ${allocation.candidateName || 'this candidate'} for "${assignmentExamination?.name || 'this examination'}"?\n\nAll CBT answers and the current result for this examination will be cleared. The candidate will be able to start again from the beginning.`
    )

    if (!confirmed) {
      return
    }

    setResettingSessionId(sessionId)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `/api/examination-sessions/${sessionId}/reset`,
        {
          method: 'POST',
          headers: getHeaders(true),
          body: JSON.stringify({
            reason: reason.trim(),
          }),
        }
      )

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to reset the candidate examination.'
          )
        )
      }

      setMessage(
        data?.message ||
          data?.Message ||
          'Candidate examination reset successfully.'
      )

      if (assignmentExamination) {
        await openAssignmentModal(
          assignmentExamination
        )
      }

      await loadPage()
    } catch (err) {
      setError(err.message)
    } finally {
      setResettingSessionId(null)
    }
  }

  async function resetAllCandidateExaminations(
    examination
  ) {
    const reason = window.prompt(
      `Reason for resetting ALL candidates for "${examination.name}"?`
    )

    if (!reason?.trim()) {
      return
    }

    const confirmed = window.confirm(
      `RESET ALL CANDIDATES for "${examination.name}"?\n\nThis clears every existing CBT answer and result for this examination. Every candidate who already started or submitted will be returned to a fresh start state.`
    )

    if (!confirmed) {
      return
    }

    setResettingAll(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `/api/examination-sessions/reset-examination/${examination.id}`,
        {
          method: 'POST',
          headers: getHeaders(true),
          body: JSON.stringify({
            reason: reason.trim(),
          }),
        }
      )

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to reset all candidate examinations.'
          )
        )
      }

      setMessage(
        data?.message ||
          data?.Message ||
          'All candidate examinations reset successfully.'
      )

      await loadPage()
    } catch (err) {
      setError(err.message)
    } finally {
      setResettingAll(false)
    }
  }

  function closeAssignmentModal() {
    if (assigning) {
      return
    }

    setShowAssignmentModal(
      false
    )

    setAssignmentExamination(
      null
    )

    setCandidates([])
    setExistingAllocations([])
    setSelectedCandidateIds([])
    setCandidateSearch('')
  }

  // =========================================================
  // ALLOCATION HELPERS
  // =========================================================

  const existingCandidateIds =
    useMemo(
      () =>
        new Set(
          existingAllocations.map(
            (allocation) =>
              allocation.candidateId
          )
        ),
      [existingAllocations]
    )

  function isCandidateActive(
    candidate
  ) {
    return (
      String(
        candidate.status ||
          ''
      ).toLowerCase() ===
      'active'
    )
  }

  function isAlreadyAssigned(
    candidateId
  ) {
    return existingCandidateIds.has(
      candidateId
    )
  }

  const filteredCandidates =
    useMemo(
      () => {
        const search =
          candidateSearch
            .trim()
            .toLowerCase()

        return candidates.filter(
          (candidate) => {
            if (!search) {
              return true
            }

            const searchable = [
              candidate.examinationNumber,
              candidate.registrationNumber,
              candidate.firstName,
              candidate.middleName,
              candidate.lastName,
              candidate.emailAddress,
              candidate.phoneNumber,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()

            return searchable.includes(
              search
            )
          }
        )
      },
      [
        candidates,
        candidateSearch,
      ]
    )

  const selectableCandidates =
    useMemo(
      () =>
        filteredCandidates.filter(
          (candidate) =>
            isCandidateActive(
              candidate
            ) &&
            !isAlreadyAssigned(
              candidate.id
            )
        ),
      [
        filteredCandidates,
        existingCandidateIds,
      ]
    )

  function toggleCandidate(
    candidateId
  ) {
    if (
      isAlreadyAssigned(
        candidateId
      )
    ) {
      return
    }

    setSelectedCandidateIds(
      (current) =>
        current.includes(
          candidateId
        )
          ? current.filter(
              (id) =>
                id !==
                candidateId
            )
          : [
              ...current,
              candidateId,
            ]
    )
  }

  function selectAllAvailable() {
    const ids =
      selectableCandidates.map(
        (candidate) =>
          candidate.id
      )

    setSelectedCandidateIds(
      ids
    )
  }

  function clearCandidateSelection() {
    setSelectedCandidateIds(
      []
    )
  }

  function getCandidateName(
    candidate
  ) {
    return [
      candidate.firstName,
      candidate.middleName,
      candidate.lastName,
    ]
      .filter(Boolean)
      .join(' ')
  }

  // =========================================================
  // ASSIGN CANDIDATES
  // =========================================================

  async function assignCandidates(
    event
  ) {
    event.preventDefault()

    if (
      !assignmentExamination?.id
    ) {
      return
    }

    if (
      selectedCandidateIds.length ===
      0
    ) {
      setError(
        'Select at least one candidate to assign.'
      )

      return
    }

    setAssigning(true)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          '/api/examination-candidates/bulk',
          {
            method:
              'POST',

            headers:
              getHeaders(
                true
              ),

            body:
              JSON.stringify({
                examinationId:
                  assignmentExamination.id,

                candidateIds:
                  selectedCandidateIds,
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
          'You do not have permission to assign candidates to examinations.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to assign candidates to examination.'
          )
        )
      }

      const assigned =
        data?.assigned ??
        selectedCandidateIds.length

      const alreadyAssigned =
        data?.alreadyAssigned ??
        0

      const examinationName =
        assignmentExamination.name

      closeAssignmentModal()

      if (
        alreadyAssigned > 0
      ) {
        setMessage(
          `${assigned} candidate(s) assigned to ${examinationName}. ${alreadyAssigned} candidate(s) were already assigned.`
        )
      } else {
        setMessage(
          `${assigned} candidate(s) assigned to ${examinationName} successfully.`
        )
      }
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setAssigning(false)
    }
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="examinations-page">
      <section className="admin-hero examinations-hero">
        <div>
          <span className="eyebrow">
            Examination Management
          </span>

          <h1>
            Examinations
          </h1>

          <p>
            Create, publish and manage examinations
            available to candidates.
          </p>
        </div>

        <div className="examination-header-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={loadPage}
            disabled={loading}
          >
            {loading
              ? 'Refreshing...'
              : 'Refresh'}
          </button>

          {canManage && (
            <button
              className="primary-button compact"
              type="button"
              onClick={openCreateModal}
            >
              + Create Examination
            </button>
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
        <div className="admin-stat-card">
          <span>
            Total Examinations
          </span>

          <strong>
            {examinations.length}
          </strong>
        </div>

        <div className="admin-stat-card">
          <span>
            Draft
          </span>

          <strong>
            {
              examinations.filter(
                (x) =>
                  x.status ===
                  'Draft'
              ).length
            }
          </strong>
        </div>

        <div className="admin-stat-card">
          <span>
            Active
          </span>

          <strong>
            {
              examinations.filter(
                (x) =>
                  x.status ===
                  'Active'
              ).length
            }
          </strong>
        </div>

        <div className="admin-stat-card">
          <span>
            Completed
          </span>

          <strong>
            {
              examinations.filter(
                (x) =>
                  x.status ===
                  'Completed'
              ).length
            }
          </strong>
        </div>
      </section>

      <section className="admin-section-card">
        <div className="admin-section-heading">
          <div>
            <span className="eyebrow">
              Examination Catalogue
            </span>

            <h2>
              All examinations
            </h2>
          </div>
        </div>

        {loading &&
          examinations.length === 0 && (
            <div className="empty-state">
              Loading examinations...
            </div>
          )}

        {!loading &&
          examinations.length === 0 && (
            <div className="empty-state">
              <h3>
                No examinations
              </h3>

              <p>
                Create your first examination to get started.
              </p>
            </div>
          )}

        {examinations.length > 0 && (
          <div className="session-table-wrap">
            <table className="session-table">
              <thead>
                <tr>
                  <th>
                    Examination
                  </th>

                  <th>
                    Course
                  </th>

                  <th>
                    Period
                  </th>

                  <th>
                    Duration
                  </th>

                  <th>
                    Questions
                  </th>

                  <th>
                    Pass Mark
                  </th>

                  <th>
                    Status
                  </th>

                  {canManage && (
                    <th>
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {examinations.map(
                  (examination) => {
                    const nextStatus =
                      getNextStatus(
                        examination.status
                      )

                    return (
                      <tr
                        key={
                          examination.id
                        }
                      >
                        <td>
                          <strong>
                            {
                              examination.name
                            }
                          </strong>

                          <span className="table-subtext">
                            {
                              examination.code
                            }
                          </span>
                        </td>

                        <td>
                          {
                            examination.subjectName
                          }
                        </td>

                        <td>
                          {
                            examination
                              .examinationPeriodName
                          }
                        </td>

                        <td>
                          {
                            examination
                              .durationMinutes
                          }{' '}
                          min
                        </td>

                        <td>
                          {
                            examination
                              .totalQuestions
                          }
                        </td>

                        <td>
                          {
                            examination
                              .passMarkPercentage
                          }
                          %
                        </td>

                        <td>
                          <span
                            className={`exam-status exam-status-${examination.status?.toLowerCase()}`}
                          >
                            {
                              examination.status
                            }
                          </span>
                        </td>

                        {canManage && (
                          <td>
                            <div className="exam-actions"><ExamPauseButton examination={examination} kind="cbt" token={token} onChanged={loadPage} onError={setError} />
                              <button
                                type="button"
                                className="question-action-button primary"
                                onClick={() =>
                                  openAssignmentModal(
                                    examination
                                  )
                                }
                              >
                                Assign Candidates
                              </button>

                              {examination.status === 'Active' && (
                                <button
                                  type="button"
                                  className="exam-reset-button"
                                  onClick={() =>
                                    resetAllCandidateExaminations(
                                      examination
                                    )
                                  }
                                  disabled={resettingAll}
                                  title="Reset every candidate who has started this examination"
                                >
                                  {resettingAll
                                    ? 'Resetting...'
                                    : 'Reset All'}
                                </button>
                              )}

                              {nextStatus && (
                                <button
                                  type="button"
                                  className="small-action-button"
                                  onClick={() =>
                                    changeStatus(
                                      examination,
                                      nextStatus
                                    )
                                  }
                                >
                                  {nextStatus ===
                                  'Published'
                                    ? 'Publish'
                                    : nextStatus ===
                                        'Active'
                                      ? 'Activate'
                                      : 'Complete'}
                                </button>
                              )}

                              {[
                                'Draft',
                                'Published',
                                'Active',
                              ].includes(
                                examination.status
                              ) && (
                                <button
                                  type="button"
                                  className="exam-cancel-button"
                                  onClick={() =>
                                    changeStatus(
                                      examination,
                                      'Cancelled'
                                    )
                                  }
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  }
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =====================================================
          CREATE EXAMINATION MODAL
          ===================================================== */}

      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card examination-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  New Examination
                </span>

                <h2>
                  Create Examination
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeCreateModal
                }
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                createExamination
              }
            >
              <div className="exam-form-grid">
                <div className="exam-form-full">
                  <label>
                    Examination Period
                  </label>

                  <select
                    name="examinationPeriodId"
                    value={
                      form.examinationPeriodId
                    }
                    onChange={
                      updateForm
                    }
                    required
                  >
                    <option value="">
                      Select examination period
                    </option>

                    {periods.map(
                      (period) => (
                        <option
                          key={
                            period.id
                          }
                          value={
                            period.id
                          }
                        >
                          {period.name}{' '}
                          ({period.year})
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="exam-form-full">
                  <label>
                    Course
                  </label>

                  <select
                    name="subjectId"
                    value={
                      form.subjectId
                    }
                    onChange={
                      updateForm
                    }
                    required
                  >
                    <option value="">
                      Select course
                    </option>

                    {activeSubjects.map(
                      (subject) => (
                        <option
                          key={
                            subject.id
                          }
                          value={
                            subject.id
                          }
                        >
                          {subject.name}{' '}
                          ({subject.code})
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="exam-form-full">
                  <label>
                    Examination Name
                  </label>

                  <input
                    name="name"
                    value={
                      form.name
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="e.g. Medical Surgical Nursing Paper 1"
                    required
                  />
                </div>

                <div>
                  <label>
                    Code
                  </label>

                  <input
                    name="code"
                    value={
                      form.code
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="e.g. MSN-P1"
                    required
                  />
                </div>

                <div>
                  <label>
                    Duration (minutes)
                  </label>

                  <input
                    type="number"
                    name="durationMinutes"
                    min="1"
                    value={
                      form.durationMinutes
                    }
                    onChange={
                      updateForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Total Questions
                  </label>

                  <input
                    type="number"
                    name="totalQuestions"
                    min="1"
                    value={
                      form.totalQuestions
                    }
                    onChange={
                      updateForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Pass Mark (%)
                  </label>

                  <input
                    type="number"
                    name="passMarkPercentage"
                    min="0"
                    max="100"
                    step="0.01"
                    value={
                      form.passMarkPercentage
                    }
                    onChange={
                      updateForm
                    }
                    required
                  />
                </div>
              </div>

              <div className="exam-options">
                <label>
                  <input
                    type="checkbox"
                    name="randomizeQuestions"
                    checked={
                      form.randomizeQuestions
                    }
                    onChange={
                      updateForm
                    }
                  />

                  <span>
                    Randomize questions
                  </span>
                </label>

                <label>
                  <input
                    type="checkbox"
                    name="randomizeOptions"
                    checked={
                      form.randomizeOptions
                    }
                    onChange={
                      updateForm
                    }
                  />

                  <span>
                    Randomize answer options
                  </span>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeCreateModal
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
                    ? 'Creating...'
                    : 'Create Examination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          ASSIGN CANDIDATES MODAL
          ===================================================== */}

      {showAssignmentModal &&
        assignmentExamination && (
          <div className="modal-backdrop">
            <div className="modal-card question-modal">
              <div className="modal-heading">
                <div>
                  <span className="eyebrow">
                    Candidate Allocation
                  </span>

                  <h2>
                    Assign Candidates
                  </h2>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={
                    closeAssignmentModal
                  }
                  disabled={
                    assigning
                  }
                >
                  ×
                </button>
              </div>

              <div className="recovery-summary">
                <div>
                  <span>
                    Examination
                  </span>

                  <strong>
                    {
                      assignmentExamination.name
                    }
                  </strong>
                </div>

                <div>
                  <span>
                    Code
                  </span>

                  <strong>
                    {
                      assignmentExamination.code
                    }
                  </strong>
                </div>

                <div>
                  <span>
                    Already Assigned
                  </span>

                  <strong>
                    {
                      existingAllocations.length
                    }
                  </strong>
                </div>
              </div>

              <div className="question-full-field">
                <label>
                  Find Candidate
                </label>

                <input
                  type="search"
                  value={
                    candidateSearch
                  }
                  onChange={
                    (event) =>
                      setCandidateSearch(
                        event.target.value
                      )
                  }
                  placeholder="Search by name, examination number or registration number..."
                />
              </div>

              <div className="assignment-toolbar">
                <div>
                  <strong>
                    {
                      selectedCandidateIds.length
                    }{' '}
                    selected
                  </strong>

                  <span className="table-subtext">
                    {
                      selectableCandidates.length
                    }{' '}
                    candidate(s) available
                  </span>
                </div>

                <div className="exam-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      selectAllAvailable
                    }
                    disabled={
                      assignmentLoading ||
                      selectableCandidates.length ===
                        0
                    }
                  >
                    Select All
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      clearCandidateSelection
                    }
                    disabled={
                      selectedCandidateIds.length ===
                      0
                    }
                  >
                    Clear
                  </button>
                </div>
              </div>

              {assignmentLoading ? (
                <div className="empty-state">
                  Loading candidates...
                </div>
              ) : filteredCandidates.length ===
                0 ? (
                <div className="empty-state">
                  <h3>
                    No candidates found
                  </h3>

                  <p>
                    No candidates match the current search.
                  </p>
                </div>
              ) : (
                <div className="candidate-assignment-list">
                  {filteredCandidates.map(
                    (candidate) => {
                      const alreadyAssigned =
                        isAlreadyAssigned(
                          candidate.id
                        )

                      const active =
                        isCandidateActive(
                          candidate
                        )

                      const disabled =
                        alreadyAssigned ||
                        !active

                      const selected =
                        selectedCandidateIds.includes(
                          candidate.id
                        )

                      return (
                        <label
                          className={`candidate-assignment-item ${
                            disabled
                              ? 'disabled'
                              : ''
                          } ${
                            selected
                              ? 'selected'
                              : ''
                          }`}
                          key={
                            candidate.id
                          }
                        >
                          <input
                            type="checkbox"
                            checked={
                              selected
                            }
                            disabled={
                              disabled ||
                              assigning
                            }
                            onChange={() =>
                              toggleCandidate(
                                candidate.id
                              )
                            }
                          />

                          <div className="candidate-avatar">
                            {[
                              candidate.firstName?.[0],
                              candidate.lastName?.[0],
                            ]
                              .filter(Boolean)
                              .join('')
                              .toUpperCase() ||
                              'C'}
                          </div>

                          <div className="candidate-assignment-details">
                            <strong>
                              {getCandidateName(
                                candidate
                              )}
                            </strong>

                            <span>
                              {
                                candidate.examinationNumber
                              }

                              {candidate.registrationNumber
                                ? ` · ${candidate.registrationNumber}`
                                : ''}
                            </span>
                          </div>

                          <div className="candidate-assignment-state">
                            {alreadyAssigned ? (
                              <span className="question-status approved">
                                Assigned
                              </span>
                            ) : !active ? (
                              <span className="question-status rejected">
                                Inactive
                              </span>
                            ) : selected ? (
                              <span className="question-status submittedforreview">
                                Selected
                              </span>
                            ) : (
                              <span className="table-subtext">
                                Available
                              </span>
                            )}
                          </div>
                        </label>
                      )
                    }
                  )}
                </div>
              )}

              {existingAllocations.length > 0 && (
                <section className="reset-candidate-section">
                  <div className="reset-candidate-heading">
                    <div>
                      <span className="eyebrow">
                        Examination Recovery
                      </span>
                      <h3>Assigned candidates</h3>
                      <p>
                        Reset one candidate to clear their CBT attempt and allow a fresh start.
                      </p>
                    </div>
                  </div>

                  <div className="reset-candidate-list">
                    {existingAllocations.map(
                      (allocation) => {
                        const sessionId =
                          allocation.session
                            ?.sessionId
                        const busy =
                          resettingSessionId ===
                          sessionId

                        return (
                          <div
                            className="reset-candidate-row"
                            key={allocation.allocationId}
                          >
                            <div>
                              <strong>
                                {allocation.candidateName}
                              </strong>
                              <span className="table-subtext">
                                {allocation.examinationNumber || '—'} · {allocation.session?.status || allocation.status || 'Pending'}
                              </span>
                            </div>

                            <button
                              type="button"
                              className="exam-reset-button"
                              onClick={() =>
                                resetCandidateExamination(
                                  allocation
                                )
                              }
                              disabled={
                                !sessionId ||
                                busy ||
                                assignmentExamination?.status !== 'Active'
                              }
                              title={
                                assignmentExamination?.status !== 'Active'
                                  ? 'The examination must be Active before a candidate can be reset'
                                  : sessionId
                                    ? 'Reset this candidate examination'
                                    : 'Candidate has not started yet'
                              }
                            >
                              {busy
                                ? 'Resetting...'
                                : 'Reset Candidate'}
                            </button>
                          </div>
                        )
                      }
                    )}
                  </div>
                </section>
              )}

              <form
                onSubmit={
                  assignCandidates
                }
              >
                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      closeAssignmentModal
                    }
                    disabled={
                      assigning
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button compact"
                    disabled={
                      assigning ||
                      assignmentLoading ||
                      selectedCandidateIds.length ===
                        0
                    }
                  >
                    {assigning
                      ? 'Assigning...'
                      : `Assign ${selectedCandidateIds.length} Candidate${
                          selectedCandidateIds.length ===
                          1
                            ? ''
                            : 's'
                        }`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
    </div>
  )
}

export default Examinations