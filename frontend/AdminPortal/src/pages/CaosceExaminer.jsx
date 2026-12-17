import { useEffect, useMemo, useState } from 'react'

function CaosceExaminer({ token, user }) {
  // =========================================================
  // STATIONS
  // =========================================================

  const [stations, setStations] = useState([])
  const [loadingStations, setLoadingStations] = useState(false)

  const [selectedStation, setSelectedStation] = useState(null)

  // =========================================================
  // CANDIDATE QUEUE
  // =========================================================

  const [candidates, setCandidates] = useState([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)

  const [candidateSearch, setCandidateSearch] = useState('')
  const [candidateStatusFilter, setCandidateStatusFilter] =
    useState('All')

  // =========================================================
  // SESSION
  // =========================================================

  const [selectedSession, setSelectedSession] = useState(null)
  const [loadingSession, setLoadingSession] = useState(false)

  const [startingSessionId, setStartingSessionId] = useState(null)

  // =========================================================
  // CHECKLIST
  // =========================================================

  const [checklistItems, setChecklistItems] = useState([])
  const [loadingChecklist, setLoadingChecklist] = useState(false)

  const [savingChecklistItemId, setSavingChecklistItemId] =
    useState(null)

  const [savingAllScores, setSavingAllScores] = useState(false)

  // Tracks checklist rows changed since the last successful save.
  const [dirtyChecklistIds, setDirtyChecklistIds] =
    useState([])

  // =========================================================
  // SUBMISSION
  // =========================================================

  const [examinerComments, setExaminerComments] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [showSubmitReview, setShowSubmitReview] = useState(false)

  // =========================================================
  // MESSAGES
  // =========================================================

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const roles = user?.roles || []

  const isAdministrator =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadStations()
    }
  }, [token])

  // =========================================================
  // API HELPERS
  // =========================================================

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
    const contentType =
      response.headers.get('content-type') || ''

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

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  async function ensureApiSuccess(
    response,
    data,
    fallback
  ) {
    if (response.status === 401) {
      throw new Error(
        'Your session has expired. Please sign in again.'
      )
    }

    if (response.status === 403) {
      throw new Error(
        'You do not have permission to perform this action.'
      )
    }

    if (!response.ok) {
      throw new Error(
        getErrorMessage(
          data,
          fallback
        )
      )
    }
  }

  // =========================================================
  // LOAD ASSIGNED STATIONS
  // =========================================================

  async function loadStations() {
    setLoadingStations(true)
    setError('')

    try {
      const response = await fetch(
        '/api/caosce-examiner-scoring/my-stations',
        {
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      await ensureApiSuccess(
        response,
        data,
        'Unable to load assigned CAOSCE Procedure stations.'
      )

      const stationList =
        Array.isArray(data)
          ? data
          : []

      setStations(stationList)

      if (selectedStation?.caosceStationId) {
        const refreshed =
          stationList.find(
            (station) =>
              String(
                station.caosceStationId
              ) ===
              String(
                selectedStation.caosceStationId
              )
          )

        if (refreshed) {
          setSelectedStation(
            refreshed
          )
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingStations(false)
    }
  }

  // =========================================================
  // OPEN STATION
  // =========================================================

  async function openStation(station) {
    setSelectedStation(station)

    setCandidates([])
    setCandidateSearch('')
    setCandidateStatusFilter('All')

    closeSessionWorkspace()

    setError('')
    setMessage('')

    await loadCandidates(
      station.caosceStationId
    )
  }

  function closeStation() {
    if (
      startingSessionId ||
      submitting ||
      savingAllScores ||
      savingChecklistItemId
    ) {
      return
    }

    setSelectedStation(null)
    setCandidates([])
    setCandidateSearch('')
    setCandidateStatusFilter('All')

    closeSessionWorkspace()
  }

  // =========================================================
  // LOAD CANDIDATES
  // =========================================================

  async function loadCandidates(stationId) {
    if (!stationId) {
      return
    }

    setLoadingCandidates(true)
    setError('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/stations/${stationId}/candidates`,
        {
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      await ensureApiSuccess(
        response,
        data,
        'Unable to load candidates for this Procedure station.'
      )

      setCandidates(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingCandidates(false)
    }
  }

  // =========================================================
  // CANDIDATE FILTER
  // =========================================================

  const filteredCandidates =
    useMemo(() => {
      const search =
        candidateSearch
          .trim()
          .toLowerCase()

      return candidates.filter(
        (candidate) => {
          if (
            candidateStatusFilter !==
              'All' &&
            String(
              candidate.status ||
              ''
            ).toLowerCase() !==
              candidateStatusFilter
                .toLowerCase()
          ) {
            return false
          }

          if (!search) {
            return true
          }

          const searchable = [
            candidate.candidateName,
            candidate.examinationNumber,
            candidate.registrationNumber,
            candidate.examinerName,
            candidate.status,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          return searchable.includes(
            search
          )
        }
      )
    }, [
      candidates,
      candidateSearch,
      candidateStatusFilter,
    ])

  const pendingCandidateCount =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            String(
              candidate.status
            ).toLowerCase() ===
            'pending'
        ).length,
      [candidates]
    )

  const inProgressCandidateCount =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            String(
              candidate.status
            ).toLowerCase() ===
            'inprogress'
        ).length,
      [candidates]
    )

  const completedCandidateCount =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            String(
              candidate.status
            ).toLowerCase() ===
            'completed'
        ).length,
      [candidates]
    )

  // =========================================================
  // LOAD ONE SESSION
  // =========================================================

  async function openSession(candidate) {
    if (!candidate?.sessionId) {
      return
    }

    setSelectedSession(null)
    setChecklistItems([])
    setDirtyChecklistIds([])
    setExaminerComments('')
    setShowSubmitReview(false)

    setLoadingSession(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/sessions/${candidate.sessionId}`,
        {
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      await ensureApiSuccess(
        response,
        data,
        'Unable to load the candidate Procedure session.'
      )

      setSelectedSession(data)

      setExaminerComments(
        data?.examinerComments ||
        ''
      )

      if (
        String(
          data?.status ||
          ''
        ).toLowerCase() ===
        'inprogress'
      ) {
        await loadChecklist(
          data.id
        )
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingSession(false)
    }
  }

  function closeSessionWorkspace() {
    if (
      startingSessionId ||
      submitting ||
      savingAllScores ||
      savingChecklistItemId
    ) {
      return
    }

    setSelectedSession(null)
    setChecklistItems([])
    setDirtyChecklistIds([])
    setExaminerComments('')
    setShowSubmitReview(false)
  }

  // =========================================================
  // START / CLAIM SESSION
  // =========================================================

  async function startSession() {
    if (!selectedSession?.id) {
      return
    }

    const confirmed =
      window.confirm(
        `Start Procedure Station ${selectedSession.stationNumber} for ${selectedSession.candidateName}?`
      )

    if (!confirmed) {
      return
    }

    setStartingSessionId(
      selectedSession.id
    )

    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/sessions/${selectedSession.id}/start`,
        {
          method: 'POST',
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      await ensureApiSuccess(
        response,
        data,
        'Unable to start the Procedure station.'
      )

      await reloadSession(
        selectedSession.id
      )

      await loadChecklist(
        selectedSession.id
      )

      setMessage(
        data?.resumed
          ? 'Procedure station resumed successfully.'
          : 'Procedure station started successfully.'
      )

      if (
        selectedStation?.caosceStationId
      ) {
        await loadCandidates(
          selectedStation.caosceStationId
        )
      }

      await loadStations()
    } catch (err) {
      setError(err.message)
    } finally {
      setStartingSessionId(null)
    }
  }

  // =========================================================
  // RELOAD SESSION
  // =========================================================

  async function reloadSession(sessionId) {
    const response = await fetch(
      `/api/caosce-examiner-scoring/sessions/${sessionId}`,
      {
        headers: getHeaders(),
      }
    )

    const data = await readResponse(response)

    await ensureApiSuccess(
      response,
      data,
      'Unable to refresh Procedure session.'
    )

    setSelectedSession(data)

    setExaminerComments(
      data?.examinerComments ||
      ''
    )

    return data
  }

  // =========================================================
  // LOAD CHECKLIST
  // =========================================================

  async function loadChecklist(sessionId) {
    if (!sessionId) {
      return
    }

    setLoadingChecklist(true)
    setError('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/sessions/${sessionId}/checklist`,
        {
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      await ensureApiSuccess(
        response,
        data,
        'Unable to load Procedure checklist.'
      )

      const items =
        Array.isArray(
          data?.checklistItems
        )
          ? data.checklistItems
          : []

      setChecklistItems(
        items.map(
          (item) => ({
            ...item,

            awardedMark:
              item.awardedMark ?? 0,

            criticalItemFailed:
              item.criticalItemFailed ===
              true,

            comment:
              item.comment || '',
          })
        )
      )

      setDirtyChecklistIds([])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingChecklist(false)
    }
  }

  // =========================================================
  // CHECKLIST LOCAL EDITS
  // =========================================================

  function updateChecklistItem(
    itemId,
    field,
    value
  ) {
    setChecklistItems(
      (current) =>
        current.map(
          (item) => {
            if (
              item.id !== itemId
            ) {
              return item
            }

            return {
              ...item,
              [field]: value,
            }
          }
        )
    )

    setDirtyChecklistIds(
      (current) =>
        current.includes(itemId)
          ? current
          : [
              ...current,
              itemId,
            ]
    )
  }

  // =========================================================
  // SCORE VALIDATION
  // =========================================================

  function validateChecklistItem(item) {
    const mark =
      Number(
        item.awardedMark
      )

    const maximumMark =
      Number(
        item.maximumMark
      )

    if (
      Number.isNaN(mark) ||
      mark < 0 ||
      mark > maximumMark
    ) {
      return `Awarded mark for "${item.criterion}" must be between 0 and ${maximumMark}.`
    }

    if (
      item.criticalItemFailed &&
      !item.isCritical
    ) {
      return `"${item.criterion}" is not a critical criterion.`
    }

    return null
  }

  // =========================================================
  // SAVE ONE SCORE
  // =========================================================

  async function saveChecklistScore(
    item,
    {
      showSuccessMessage = true,
    } = {}
  ) {
    if (!selectedSession?.id) {
      return false
    }

    const validationError =
      validateChecklistItem(
        item
      )

    if (validationError) {
      setError(
        validationError
      )

      return false
    }

    setSavingChecklistItemId(
      item.id
    )

    setError('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/sessions/${selectedSession.id}/scores`,
        {
          method: 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              caosceChecklistItemId:
                item.id,

              awardedMark:
                Number(
                  item.awardedMark
                ),

              criticalItemFailed:
                item.isCritical
                  ? item.criticalItemFailed
                  : false,

              comment:
                item.comment
                  ?.trim() ||
                null,
            }),
        }
      )

      const data = await readResponse(
        response
      )

      await ensureApiSuccess(
        response,
        data,
        `Unable to save "${item.criterion}".`
      )

      setDirtyChecklistIds(
        (current) =>
          current.filter(
            (id) =>
              id !==
              item.id
          )
      )

      if (showSuccessMessage) {
        setMessage(
          data?.message ||
          data?.Message ||
          'Checklist score saved successfully.'
        )
      }

      return true
    } catch (err) {
      setError(err.message)

      return false
    } finally {
      setSavingChecklistItemId(
        null
      )
    }
  }

  // =========================================================
  // SAVE ALL CHANGED SCORES
  // =========================================================

  async function saveAllChecklistScores() {
    if (
      dirtyChecklistIds.length ===
      0
    ) {
      setMessage(
        'All checklist scores are already saved.'
      )

      return true
    }

    setSavingAllScores(true)
    setError('')
    setMessage('')

    try {
      const dirtyItems =
        checklistItems.filter(
          (item) =>
            dirtyChecklistIds.includes(
              item.id
            )
        )

      for (
        const item
        of dirtyItems
      ) {
        const validationError =
          validateChecklistItem(
            item
          )

        if (validationError) {
          throw new Error(
            validationError
          )
        }
      }

      for (
        const item
        of dirtyItems
      ) {
        const response =
          await fetch(
            `/api/caosce-examiner-scoring/sessions/${selectedSession.id}/scores`,
            {
              method: 'POST',

              headers:
                getHeaders(true),

              body:
                JSON.stringify({
                  caosceChecklistItemId:
                    item.id,

                  awardedMark:
                    Number(
                      item.awardedMark
                    ),

                  criticalItemFailed:
                    item.isCritical
                      ? item.criticalItemFailed
                      : false,

                  comment:
                    item.comment
                      ?.trim() ||
                    null,
                }),
            }
          )

        const data =
          await readResponse(
            response
          )

        await ensureApiSuccess(
          response,
          data,
          `Unable to save "${item.criterion}".`
        )
      }

      setDirtyChecklistIds([])

      setMessage(
        `${dirtyItems.length} checklist score(s) saved successfully.`
      )

      return true
    } catch (err) {
      setError(err.message)

      return false
    } finally {
      setSavingAllScores(
        false
      )
    }
  }

  // =========================================================
  // CHECKLIST TOTALS
  // =========================================================

  const checklistMaximum =
    useMemo(
      () =>
        checklistItems.reduce(
          (total, item) =>
            total +
            Number(
              item.maximumMark ||
              0
            ),
          0
        ),
      [checklistItems]
    )

  const checklistAwarded =
    useMemo(
      () =>
        checklistItems.reduce(
          (total, item) =>
            total +
            Number(
              item.awardedMark ||
              0
            ),
          0
        ),
      [checklistItems]
    )

  const checklistPercentage =
    useMemo(
      () =>
        checklistMaximum > 0
          ? (
              checklistAwarded /
              checklistMaximum *
              100
            ).toFixed(2)
          : '0.00',
      [
        checklistAwarded,
        checklistMaximum,
      ]
    )

  const criticalFailureCount =
    useMemo(
      () =>
        checklistItems.filter(
          (item) =>
            item.isCritical &&
            item.criticalItemFailed
        ).length,
      [checklistItems]
    )

  const dirtyCount =
    dirtyChecklistIds.length

  // =========================================================
  // REVIEW BEFORE SUBMISSION
  // =========================================================

  async function openSubmitReview() {
    if (
      !selectedSession?.id
    ) {
      return
    }

    if (
      checklistItems.length ===
      0
    ) {
      setError(
        'This Procedure station does not contain any checklist criteria.'
      )

      return
    }

    for (
      const item
      of checklistItems
    ) {
      const validationError =
        validateChecklistItem(
          item
        )

      if (validationError) {
        setError(
          validationError
        )

        return
      }
    }

    if (
      dirtyChecklistIds.length >
      0
    ) {
      const saved =
        await saveAllChecklistScores()

      if (!saved) {
        return
      }
    }

    setError('')
    setShowSubmitReview(
      true
    )
  }

  function closeSubmitReview() {
    if (submitting) {
      return
    }

    setShowSubmitReview(
      false
    )
  }

  // =========================================================
  // SUBMIT SESSION
  // =========================================================

  async function submitSession() {
    if (!selectedSession?.id) {
      return
    }

    const confirmed =
      window.confirm(
        'Submit this Procedure station? Once submitted, the station will be marked Completed.'
      )

    if (!confirmed) {
      return
    }

    setSubmitting(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `/api/caosce-examiner-scoring/sessions/${selectedSession.id}/submit`,
        {
          method: 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              examinerComments:
                examinerComments
                  .trim() ||
                null,
            }),
        }
      )

      const data = await readResponse(
        response
      )

      await ensureApiSuccess(
        response,
        data,
        'Unable to submit the Procedure station.'
      )

      setShowSubmitReview(false)

      const refreshed =
        await reloadSession(
          selectedSession.id
        )

      setChecklistItems([])
      setDirtyChecklistIds([])

      setMessage(
        data?.message ||
        data?.Message ||
        `Procedure station submitted. Score: ${data?.score ?? refreshed?.score ?? 0} / ${data?.maximumScore ?? refreshed?.maximumScore ?? 0}.`
      )

      if (
        selectedStation?.caosceStationId
      ) {
        await loadCandidates(
          selectedStation.caosceStationId
        )
      }

      await loadStations()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function getStatusClass(status) {
    return String(
      status ||
      'Pending'
    )
      .toLowerCase()
  }

  function formatDateTime(value) {
    if (!value) {
      return '—'
    }

    const date =
      new Date(value)

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return '—'
    }

    return date.toLocaleString()
  }

  function candidateInitials(candidate) {
    const name =
      candidate?.candidateName ||
      ''

    const parts =
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean)

    if (
      parts.length === 0
    ) {
      return 'C'
    }

    if (
      parts.length === 1
    ) {
      return parts[0]
        .slice(0, 2)
        .toUpperCase()
    }

    return (
      parts[0][0] +
      parts[
        parts.length - 1
      ][0]
    ).toUpperCase()
  }

  const sessionStatus =
    String(
      selectedSession?.status ||
      ''
    )

  const sessionPending =
    sessionStatus
      .toLowerCase() ===
    'pending'

  const sessionInProgress =
    sessionStatus
      .toLowerCase() ===
    'inprogress'

  const sessionCompleted =
    sessionStatus
      .toLowerCase() ===
    'completed'

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="examinations-page">
      {/* =====================================================
          HERO
          ===================================================== */}

      <section className="admin-hero examinations-hero">
        <div>
          <span className="eyebrow">
            Clinical Examination
          </span>

          <h1>
            CAOSCE Examiner
          </h1>

          <p>
            Manage assigned Procedure stations,
            assess candidates using structured
            clinical checklists and submit final
            station scores.
          </p>
        </div>

        <div className="examination-header-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={loadStations}
            disabled={loadingStations}
          >
            {loadingStations
              ? 'Refreshing...'
              : 'Refresh'}
          </button>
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

      {/* =====================================================
          STATION LIST
          ===================================================== */}

      <section className="admin-section-card">
        <div className="admin-section-heading">
          <div>
            <span className="eyebrow">
              Procedure Stations
            </span>

            <h2>
              Assigned stations
            </h2>

            <p className="section-description">
              {isAdministrator
                ? 'Administrators can see active Procedure station assignments across the CAOSCE system.'
                : 'Only active Procedure stations assigned to your examiner account are shown.'}
            </p>
          </div>
        </div>

        {loadingStations &&
        stations.length === 0 ? (
          <div className="empty-state">
            Loading assigned stations...
          </div>
        ) : stations.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              ◎
            </div>

            <h3>
              No assigned Procedure stations
            </h3>

            <p>
              There are currently no active
              CAOSCE Procedure station assignments
              available to you.
            </p>
          </div>
        ) : (
          <div className="caosce-station-grid">
            {stations.map(
              (station) => (
                <article
                  className="caosce-station-card procedure"
                  key={
                    station.assignmentId
                  }
                >
                  <div className="caosce-station-card-top">
                    <div className="caosce-station-number">
                      {
                        station.stationNumber
                      }
                    </div>

                    <span
                      className={`exam-status exam-status-${getStatusClass(
                        station.examinationStatus
                      )}`}
                    >
                      {
                        station.examinationStatus
                      }
                    </span>
                  </div>

                  <div className="caosce-station-content">
                    <span className="eyebrow">
                      {
                        station.examinationCode
                      }
                    </span>

                    <h3>
                      {
                        station.stationName
                      }
                    </h3>

                    <span className="table-subtext">
                      {
                        station.stationCode
                      }
                      {' · '}
                      {
                        station.examinationName
                      }
                    </span>

                    <div className="caosce-station-meta">
                      <span>
                        Waiting
                        <strong>
                          {
                            station.waitingCandidates ??
                            0
                          }
                        </strong>
                      </span>

                      <span>
                        In Progress
                        <strong>
                          {
                            station.inProgressCandidates ??
                            0
                          }
                        </strong>
                      </span>

                      <span>
                        Completed
                        <strong>
                          {
                            station.completedCandidates ??
                            0
                          }
                        </strong>
                      </span>

                      <span>
                        Duration
                        <strong>
                          {
                            station.durationMinutes
                          }{' '}
                          min
                        </strong>
                      </span>

                      <span>
                        Maximum Score
                        <strong>
                          {
                            station.maximumScore ??
                            0
                          }
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="exam-actions">
                    <button
                      type="button"
                      className="question-action-button primary"
                      onClick={() =>
                        openStation(
                          station
                        )
                      }
                    >
                      Open Candidate Queue
                    </button>
                  </div>
                </article>
              )
            )}
          </div>
        )}
      </section>

      {/* =====================================================
          CANDIDATE QUEUE
          ===================================================== */}

      {selectedStation && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Candidate Queue
                </span>

                <h2>
                  Station{' '}
                  {
                    selectedStation.stationNumber
                  }
                  :{' '}
                  {
                    selectedStation.stationName
                  }
                </h2>

                <p className="section-description">
                  {
                    selectedStation.examinationName
                  }
                  {' · '}
                  {
                    selectedStation.stationCode
                  }
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeStation}
                disabled={
                  Boolean(
                    startingSessionId
                  ) ||
                  submitting ||
                  savingAllScores ||
                  Boolean(
                    savingChecklistItemId
                  )
                }
              >
                ×
              </button>
            </div>

            <div className="recovery-summary">
              <div>
                <span>
                  Waiting
                </span>

                <strong>
                  {
                    pendingCandidateCount
                  }
                </strong>
              </div>

              <div>
                <span>
                  In Progress
                </span>

                <strong>
                  {
                    inProgressCandidateCount
                  }
                </strong>
              </div>

              <div>
                <span>
                  Completed
                </span>

                <strong>
                  {
                    completedCandidateCount
                  }
                </strong>
              </div>

              <div>
                <span>
                  Total
                </span>

                <strong>
                  {
                    candidates.length
                  }
                </strong>
              </div>
            </div>

            <section className="admin-section-card">
              <div className="exam-form-grid">
                <div>
                  <label>
                    Find Candidate
                  </label>

                  <input
                    type="search"
                    value={
                      candidateSearch
                    }
                    onChange={(event) =>
                      setCandidateSearch(
                        event.target.value
                      )
                    }
                    placeholder="Search candidate name, examination number or registration number..."
                  />
                </div>

                <div>
                  <label>
                    Status
                  </label>

                  <select
                    value={
                      candidateStatusFilter
                    }
                    onChange={(event) =>
                      setCandidateStatusFilter(
                        event.target.value
                      )
                    }
                  >
                    <option value="All">
                      All Candidates
                    </option>

                    <option value="Pending">
                      Pending
                    </option>

                    <option value="InProgress">
                      In Progress
                    </option>

                    <option value="Completed">
                      Completed
                    </option>
                  </select>
                </div>
              </div>
            </section>

            {loadingCandidates ? (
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
                  No candidates match the
                  selected station and filters.
                </p>
              </div>
            ) : (
              <div className="candidate-assignment-list">
                {filteredCandidates.map(
                  (candidate) => (
                    <button
                      type="button"
                      className="candidate-assignment-item"
                      key={
                        candidate.sessionId
                      }
                      onClick={() =>
                        openSession(
                          candidate
                        )
                      }
                    >
                      <div className="candidate-avatar">
                        {candidateInitials(
                          candidate
                        )}
                      </div>

                      <div className="candidate-assignment-details">
                        <strong>
                          {
                            candidate.candidateName
                          }
                        </strong>

                        <span>
                          {
                            candidate.examinationNumber
                          }

                          {candidate.registrationNumber
                            ? ` · ${candidate.registrationNumber}`
                            : ''}
                        </span>

                        {candidate.examinerName && (
                          <span>
                            Examiner:{' '}
                            {
                              candidate.examinerName
                            }
                          </span>
                        )}
                      </div>

                      <div className="candidate-assignment-state">
                        <span
                          className={`exam-status exam-status-${getStatusClass(
                            candidate.status
                          )}`}
                        >
                          {
                            candidate.status
                          }
                        </span>
                      </div>
                    </button>
                  )
                )}
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  loadCandidates(
                    selectedStation.caosceStationId
                  )
                }
                disabled={
                  loadingCandidates
                }
              >
                Refresh Queue
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={closeStation}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          PROCEDURE SESSION WORKSPACE
          ===================================================== */}

      {selectedSession && (
        <div className="modal-backdrop caosce-submodal">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Procedure Assessment
                </span>

                <h2>
                  {
                    selectedSession.candidateName
                  }
                </h2>

                <p className="section-description">
                  Station{' '}
                  {
                    selectedSession.stationNumber
                  }
                  :{' '}
                  {
                    selectedSession.stationName
                  }
                  {' · '}
                  {
                    selectedSession.stationCode
                  }
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeSessionWorkspace
                }
                disabled={
                  Boolean(
                    startingSessionId
                  ) ||
                  submitting ||
                  savingAllScores ||
                  Boolean(
                    savingChecklistItemId
                  )
                }
              >
                ×
              </button>
            </div>

            {loadingSession ? (
              <div className="empty-state">
                Loading candidate session...
              </div>
            ) : (
              <>
                <div className="recovery-summary">
                  <div>
                    <span>
                      Examination No.
                    </span>

                    <strong>
                      {
                        selectedSession.examinationNumber
                      }
                    </strong>
                  </div>

                  <div>
                    <span>
                      Duration
                    </span>

                    <strong>
                      {
                        selectedSession.durationMinutes
                      }{' '}
                      min
                    </strong>
                  </div>

                  <div>
                    <span>
                      Status
                    </span>

                    <strong>
                      {
                        selectedSession.status
                      }
                    </strong>
                  </div>

                  <div>
                    <span>
                      Score
                    </span>

                    <strong>
                      {sessionCompleted
                        ? `${selectedSession.score ?? 0} / ${selectedSession.maximumScore ?? 0}`
                        : `${checklistAwarded} / ${checklistMaximum}`}
                    </strong>
                  </div>
                </div>

                {selectedSession.examinerInstructions && (
                  <section className="admin-section-card">
                    <div className="admin-section-heading">
                      <div>
                        <span className="eyebrow">
                          Examiner Instructions
                        </span>

                        <h3>
                          Station guidance
                        </h3>
                      </div>
                    </div>

                    <p>
                      {
                        selectedSession.examinerInstructions
                      }
                    </p>
                  </section>
                )}

                {/* =============================================
                    PENDING
                    ============================================= */}

                {sessionPending && (
                  <section className="admin-section-card">
                    <div className="empty-state">
                      <h3>
                        Candidate ready for assessment
                      </h3>

                      <p>
                        Starting the station assigns this
                        candidate session to you and changes
                        its status to In Progress.
                      </p>

                      <button
                        type="button"
                        className="primary-button compact"
                        onClick={startSession}
                        disabled={
                          Boolean(
                            startingSessionId
                          )
                        }
                      >
                        {startingSessionId
                          ? 'Starting...'
                          : 'Start Procedure Station'}
                      </button>
                    </div>
                  </section>
                )}

                {/* =============================================
                    IN PROGRESS CHECKLIST
                    ============================================= */}

                {sessionInProgress && (
                  <>
                    <section className="admin-section-card">
                      <div className="admin-section-heading">
                        <div>
                          <span className="eyebrow">
                            Assessment Checklist
                          </span>

                          <h3>
                            Examiner scoring
                          </h3>

                          <p className="section-description">
                            Score every active criterion before
                            submitting the Procedure station.
                          </p>
                        </div>

                        <div className="exam-actions">
                          <span
                            className={
                              dirtyCount > 0
                                ? 'question-status submittedforreview'
                                : 'question-status approved'
                            }
                          >
                            {dirtyCount > 0
                              ? `${dirtyCount} unsaved`
                              : 'All saved'}
                          </span>

                          <button
                            type="button"
                            className="secondary-button"
                            onClick={
                              saveAllChecklistScores
                            }
                            disabled={
                              savingAllScores ||
                              dirtyCount === 0
                            }
                          >
                            {savingAllScores
                              ? 'Saving...'
                              : 'Save All'}
                          </button>
                        </div>
                      </div>

                      {loadingChecklist ? (
                        <div className="empty-state">
                          Loading checklist...
                        </div>
                      ) : checklistItems.length ===
                        0 ? (
                        <div className="empty-state">
                          <h3>
                            No checklist criteria
                          </h3>

                          <p>
                            This Procedure station cannot be
                            scored until checklist criteria are
                            configured.
                          </p>
                        </div>
                      ) : (
                        <div className="caosce-checklist-list">
                          {checklistItems.map(
                            (item) => {
                              const dirty =
                                dirtyChecklistIds.includes(
                                  item.id
                                )

                              const saving =
                                savingChecklistItemId ===
                                item.id

                              return (
                                <article
                                  className={`caosce-checklist-score-card ${
                                    dirty
                                      ? 'dirty'
                                      : ''
                                  }`}
                                  key={
                                    item.id
                                  }
                                >
                                  <div className="caosce-checklist-score-heading">
                                    <div>
                                      <span className="eyebrow">
                                        Criterion{' '}
                                        {
                                          item.displayOrder
                                        }
                                      </span>

                                      <h3>
                                        {
                                          item.criterion
                                        }
                                      </h3>

                                      {item.description && (
                                        <p className="section-description">
                                          {
                                            item.description
                                          }
                                        </p>
                                      )}
                                    </div>

                                    <strong>
                                      {
                                        item.maximumMark
                                      }{' '}
                                      mark(s)
                                    </strong>
                                  </div>

                                  <div className="exam-form-grid">
                                    <div>
                                      <label>
                                        Awarded Mark
                                      </label>

                                      <input
                                        type="number"
                                        min="0"
                                        max={
                                          item.maximumMark
                                        }
                                        step="0.01"
                                        value={
                                          item.awardedMark
                                        }
                                        onChange={(event) =>
                                          updateChecklistItem(
                                            item.id,
                                            'awardedMark',
                                            event.target.value
                                          )
                                        }
                                      />
                                    </div>

                                    {item.isCritical && (
                                      <label className="administration-role-option">
                                        <input
                                          type="checkbox"
                                          checked={
                                            item.criticalItemFailed
                                          }
                                          onChange={(event) =>
                                            updateChecklistItem(
                                              item.id,
                                              'criticalItemFailed',
                                              event.target.checked
                                            )
                                          }
                                        />

                                        <span>
                                          <strong>
                                            Critical Failure
                                          </strong>

                                          <small>
                                            Mark this only if the
                                            candidate failed this
                                            critical safety criterion.
                                          </small>
                                        </span>
                                      </label>
                                    )}
                                  </div>

                                  <div className="question-full-field">
                                    <label>
                                      Criterion Comment
                                    </label>

                                    <textarea
                                      rows="2"
                                      value={
                                        item.comment
                                      }
                                      onChange={(event) =>
                                        updateChecklistItem(
                                          item.id,
                                          'comment',
                                          event.target.value
                                        )
                                      }
                                      placeholder="Optional observation or scoring note..."
                                    />
                                  </div>

                                  <div className="modal-actions">
                                    <button
                                      type="button"
                                      className="secondary-button"
                                      onClick={() =>
                                        saveChecklistScore(
                                          item
                                        )
                                      }
                                      disabled={
                                        saving ||
                                        savingAllScores
                                      }
                                    >
                                      {saving
                                        ? 'Saving...'
                                        : dirty
                                          ? 'Save Criterion'
                                          : 'Saved'}
                                    </button>
                                  </div>
                                </article>
                              )
                            }
                          )}
                        </div>
                      )}
                    </section>

                    <section className="admin-section-card">
                      <div className="admin-section-heading">
                        <div>
                          <span className="eyebrow">
                            Assessment Summary
                          </span>

                          <h3>
                            Current score
                          </h3>
                        </div>
                      </div>

                      <div className="recovery-summary">
                        <div>
                          <span>
                            Awarded
                          </span>

                          <strong>
                            {
                              checklistAwarded
                            }
                          </strong>
                        </div>

                        <div>
                          <span>
                            Maximum
                          </span>

                          <strong>
                            {
                              checklistMaximum
                            }
                          </strong>
                        </div>

                        <div>
                          <span>
                            Percentage
                          </span>

                          <strong>
                            {
                              checklistPercentage
                            }
                            %
                          </strong>
                        </div>

                        <div>
                          <span>
                            Critical Failures
                          </span>

                          <strong>
                            {
                              criticalFailureCount
                            }
                          </strong>
                        </div>
                      </div>

                      {criticalFailureCount > 0 && (
                        <div className="alert error">
                          A critical-item failure has been
                          recorded. Under the current CAOSCE
                          scoring rules, this Procedure station
                          cannot result in a pass while a
                          critical failure remains recorded.
                        </div>
                      )}

                      <div className="question-full-field">
                        <label>
                          Examiner Comments
                        </label>

                        <textarea
                          rows="4"
                          value={
                            examinerComments
                          }
                          onChange={(event) =>
                            setExaminerComments(
                              event.target.value
                            )
                          }
                          placeholder="Optional overall examiner comments for this Procedure station..."
                        />
                      </div>

                      <div className="modal-actions">
                        <button
                          type="button"
                          className="primary-button compact"
                          onClick={
                            openSubmitReview
                          }
                          disabled={
                            submitting ||
                            savingAllScores ||
                            checklistItems.length ===
                              0
                          }
                        >
                          Review & Submit
                        </button>
                      </div>
                    </section>
                  </>
                )}

                {/* =============================================
                    COMPLETED
                    ============================================= */}

                {sessionCompleted && (
                  <section className="admin-section-card">
                    <div className="alert success">
                      This Procedure station has been completed
                      and submitted.
                    </div>

                    <div className="recovery-summary">
                      <div>
                        <span>
                          Score
                        </span>

                        <strong>
                          {
                            selectedSession.score ??
                            0
                          }{' '}
                          /{' '}
                          {
                            selectedSession.maximumScore ??
                            0
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Percentage
                        </span>

                        <strong>
                          {
                            selectedSession.percentageScore ??
                            0
                          }
                          %
                        </strong>
                      </div>

                      <div>
                        <span>
                          Result
                        </span>

                        <strong>
                          {
                            selectedSession.hasPassed
                              ? 'Pass'
                              : 'Fail'
                          }
                        </strong>
                      </div>

                      <div>
                        <span>
                          Completed
                        </span>

                        <strong>
                          {formatDateTime(
                            selectedSession.completedAtUtc
                          )}
                        </strong>
                      </div>
                    </div>

                    {selectedSession.examinerComments && (
                      <div className="candidate-password-note">
                        <strong>
                          Examiner Comments
                        </strong>

                        <p>
                          {
                            selectedSession.examinerComments
                          }
                        </p>
                      </div>
                    )}
                  </section>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      closeSessionWorkspace
                    }
                    disabled={
                      submitting ||
                      savingAllScores ||
                      Boolean(
                        savingChecklistItemId
                      )
                    }
                  >
                    Back to Queue
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================
          SUBMIT REVIEW
          ===================================================== */}

      {showSubmitReview &&
        selectedSession && (
          <div className="modal-backdrop caosce-submodal">
            <div className="modal-card examination-modal">
              <div className="modal-heading">
                <div>
                  <span className="eyebrow">
                    Final Review
                  </span>

                  <h2>
                    Submit Procedure Station
                  </h2>

                  <p className="section-description">
                    {
                      selectedSession.candidateName
                    }
                    {' · Station '}
                    {
                      selectedSession.stationNumber
                    }
                  </p>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={
                    closeSubmitReview
                  }
                  disabled={
                    submitting
                  }
                >
                  ×
                </button>
              </div>

              <div className="candidate-password-note">
                Review the assessment carefully. Once submitted,
                the Procedure station will be marked Completed
                and the candidate's CAOSCE result may be
                recalculated.
              </div>

              <div className="recovery-summary">
                <div>
                  <span>
                    Awarded Score
                  </span>

                  <strong>
                    {
                      checklistAwarded
                    }
                  </strong>
                </div>

                <div>
                  <span>
                    Maximum Score
                  </span>

                  <strong>
                    {
                      checklistMaximum
                    }
                  </strong>
                </div>

                <div>
                  <span>
                    Percentage
                  </span>

                  <strong>
                    {
                      checklistPercentage
                    }
                    %
                  </strong>
                </div>

                <div>
                  <span>
                    Critical Failures
                  </span>

                  <strong>
                    {
                      criticalFailureCount
                    }
                  </strong>
                </div>
              </div>

              <div className="session-table-wrap">
                <table className="session-table">
                  <thead>
                    <tr>
                      <th>
                        Criterion
                      </th>

                      <th>
                        Score
                      </th>

                      <th>
                        Critical
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {checklistItems.map(
                      (item) => (
                        <tr
                          key={
                            item.id
                          }
                        >
                          <td>
                            <strong>
                              {
                                item.criterion
                              }
                            </strong>
                          </td>

                          <td>
                            {
                              item.awardedMark
                            }{' '}
                            /{' '}
                            {
                              item.maximumMark
                            }
                          </td>

                          <td>
                            {item.isCritical
                              ? item.criticalItemFailed
                                ? 'FAILED'
                                : 'Passed'
                              : '—'}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              {examinerComments && (
                <div className="candidate-password-note">
                  <strong>
                    Examiner Comments
                  </strong>

                  <p>
                    {
                      examinerComments
                    }
                  </p>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeSubmitReview
                  }
                  disabled={
                    submitting
                  }
                >
                  Back to Scoring
                </button>

                <button
                  type="button"
                  className="primary-button compact"
                  onClick={
                    submitSession
                  }
                  disabled={
                    submitting
                  }
                >
                  {submitting
                    ? 'Submitting...'
                    : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

export default CaosceExaminer