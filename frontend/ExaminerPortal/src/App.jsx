import { useExamPause, PauseNotice } from './useExamPause'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import ResearchProjects from './ResearchProjects'
import ProcedureAssessment from './ProcedureAssessment'

function App() {
  // =========================================================
  // AUTHENTICATION
  // =========================================================

  const [token, setToken] = useState(
    localStorage.getItem('examinerToken') || ''
  )

  const [user, setUser] = useState(() => {
    const saved =
      localStorage.getItem('examinerUser')

    if (!saved) {
      return null
    }

    try {
      return JSON.parse(saved)
    } catch {
      return null
    }
  })

  const [username, setUsername] =
    useState('')

  const [password, setPassword] =
    useState('')

  const [loggingIn, setLoggingIn] =
    useState(false)

  // =========================================================
  // PROCEDURE STATIONS
  // =========================================================

  const [stations, setStations] =
    useState([])

  const [loadingStations, setLoadingStations] =
    useState(false)

  const [selectedStation, setSelectedStation] =
    useState(null)

  // =========================================================
  // CANDIDATES
  // =========================================================

  const [candidates, setCandidates] =
    useState([])

  const [loadingCandidates, setLoadingCandidates] =
    useState(false)

  const [candidateSearch, setCandidateSearch] =
    useState('')

  const [startingSessionId, setStartingSessionId] =
    useState(null)

  // =========================================================
  // ACTIVE PROCEDURE SESSION
  // =========================================================

  const [activeSession, setActiveSession] =
    useState(null)

  const [loadingSession, setLoadingSession] =
    useState(false)

  // =========================================================
  // PROCEDURE CHECKLIST
  // =========================================================

  const [checklist, setChecklist] =
    useState([])

  const [loadingChecklist, setLoadingChecklist] =
    useState(false)

  const [savingScoreId, setSavingScoreId] =
    useState(null)

  const [savingAllScores, setSavingAllScores] =
    useState(false)

  // =========================================================
  // FINAL SUBMISSION
  // =========================================================

  const [examinerComments, setExaminerComments] =
    useState('')

  const [submittingSession, setSubmittingSession] =
    useState(false)

  const [procedureResult, setProcedureResult] =
    useState(null)

  // =========================================================
  // GENERAL UI
  // =========================================================

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [workspace, setWorkspace] =
    useState('procedure')

  // =========================================================
  // ROLES
  // =========================================================

  const roles =
    Array.isArray(user?.roles)
      ? user.roles
      : []

  const hasPortalAccess =
    roles.includes('Examiner') ||
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  // =========================================================
  // RESPONSE HELPERS
  // =========================================================

  async function readResponse(
    response
  ) {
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
    if (
      typeof data ===
      'string'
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
    const currentToken =
      localStorage.getItem(
        'examinerToken'
      ) || token

    const headers = {
      Authorization:
        `Bearer ${currentToken}`,
    }

    if (includeJson) {
      headers['Content-Type'] =
        'application/json'
    }

    return headers
  }

  async function ensureSuccess(
    response,
    data,
    fallback
  ) {
    if (
      response.status ===
      401
    ) {
      logout()

      throw new Error(
        'Your session has expired. Please sign in again.'
      )
    }

    if (
      response.status ===
      403
    ) {
      throw new Error(
        getErrorMessage(
          data,
          'You do not have permission to perform this action.'
        )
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
  // LOGIN
  // =========================================================

  async function login(
    event
  ) {
    event.preventDefault()

    if (
      !username.trim() ||
      !password
    ) {
      setError(
        'Username and password are required.'
      )

      return
    }

    setLoggingIn(true)

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          '/api/auth/examiner-login',
          {
            method:
              'POST',

            headers: {
              'Content-Type':
                'application/json',
            },

            body:
              JSON.stringify({
                username:
                  username.trim(),

                password,
              }),
          }
        )

      const data =
        await readResponse(
          response
        )

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to sign in.'
          )
        )
      }

      if (
        !data?.accessToken ||
        !data?.user
      ) {
        throw new Error(
          'The login response was incomplete.'
        )
      }

      const loggedInRoles =
        Array.isArray(
          data.user.roles
        )
          ? data.user.roles
          : []

      const allowed =
        loggedInRoles.includes(
          'Examiner'
        ) ||
        loggedInRoles.includes(
          'SuperAdministrator'
        ) ||
        loggedInRoles.includes(
          'CentreAdministrator'
        )

      if (!allowed) {
        throw new Error(
          'This account does not have permission to use the Examiner Portal.'
        )
      }

      localStorage.setItem(
        'examinerToken',
        data.accessToken
      )

      localStorage.setItem(
        'examinerUser',
        JSON.stringify(
          data.user
        )
      )

      setToken(
        data.accessToken
      )

      setUser(
        data.user
      )

      setPassword('')

      setMessage(
        'Signed in successfully.'
      )
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setLoggingIn(false)
    }
  }

  // =========================================================
  // LOGOUT
  // =========================================================

  function logout() {
    localStorage.removeItem(
      'examinerToken'
    )

    localStorage.removeItem(
      'examinerUser'
    )

    setToken('')
    setUser(null)

    setStations([])
    setSelectedStation(null)

    setCandidates([])
    setCandidateSearch('')

    setActiveSession(null)

    setChecklist([])

    setExaminerComments('')

    setProcedureResult(null)

    setSavingScoreId(null)

    setSavingAllScores(false)

    setSubmittingSession(false)

    setStartingSessionId(null)

    setUsername('')
    setPassword('')

    setError('')
    setMessage('')
  }

  // =========================================================
  // LOAD ASSIGNED PROCEDURE STATIONS
  // =========================================================

  async function loadStations(
    background = false
  ) {
    if (!token) {
      return
    }

    if (!background) {
      setLoadingStations(true)
    }

    setError('')

    try {
      const response =
        await fetch(
          '/api/caosce-examiner-scoring/my-stations',
          {
            headers:
              getHeaders(),
          }
        )

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
        response,
        data,
        'Unable to load assigned CAOSCE stations.'
      )

      const loadedStations =
        Array.isArray(data)
          ? data
          : []

      setStations(
        loadedStations
      )

      setSelectedStation(current => {
        if (!current?.caosceStationId) return current
        return loadedStations.find(station =>
          station.caosceStationId === current.caosceStationId) || current
      })
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      if (!background) {
        setLoadingStations(false)
      }
    }
  }

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  const pauseState = useExamPause(token, 'caosce', activeSession?.id)

  useEffect(() => {
    if (
      token &&
      user &&
      hasPortalAccess
    ) {
      // Initial authenticated data load.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadStations()
    }

    // loadStations intentionally runs when the authenticated
    // examiner identity changes. Station refreshes are handled
    // explicitly elsewhere in the portal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user, hasPortalAccess])

  // =========================================================
  // OPEN STATION
  // =========================================================

  async function openStation(
    station
  ) {
    setSelectedStation(
      station
    )

    setCandidates([])

    setCandidateSearch('')

    setActiveSession(null)

    setChecklist([])

    setProcedureResult(null)

    setExaminerComments('')

    setError('')
    setMessage('')

    await loadCandidates(
      station.caosceStationId
    )
  }

  function closeStation() {
    setSelectedStation(null)

    setCandidates([])

    setCandidateSearch('')

    setActiveSession(null)

    setChecklist([])

    setExaminerComments('')

    setProcedureResult(null)

    setError('')
    setMessage('')
  }

  function closeSession() {
    setActiveSession(null)

    setChecklist([])

    setExaminerComments('')

    setProcedureResult(null)

    setError('')
    setMessage('')
  }

  // =========================================================
  // LOAD CANDIDATES
  // =========================================================

  async function loadCandidates(
    stationId =
      selectedStation
        ?.caosceStationId
  ) {
    if (!stationId) {
      return
    }

    setLoadingCandidates(true)

    setError('')

    try {
      const response =
        await fetch(
          `/api/caosce-examiner-scoring/stations/${stationId}/candidates`,
          {
            headers:
              getHeaders(),
          }
        )

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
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
      setError(
        err.message
      )
    } finally {
      setLoadingCandidates(false)
    }
  }

  // =========================================================
  // SEARCH CANDIDATES
  // =========================================================

  const filteredCandidates =
    useMemo(
      () => {
        const search =
          candidateSearch
            .trim()
            .toLowerCase()

        if (!search) {
          return candidates
        }

        return candidates.filter(
          (candidate) => {
            const values = [
              candidate.candidateName,
              candidate.examinationNumber,
              candidate.registrationNumber,
            ]

            return values
              .filter(Boolean)
              .some(
                (value) =>
                  String(value)
                    .toLowerCase()
                    .includes(search)
              )
          }
        )
      },
      [
        candidates,
        candidateSearch,
      ]
    )

  // =========================================================
  // LOAD ONE SESSION
  // =========================================================

  async function loadSession(
    sessionId,
    loadScoringChecklist = false
  ) {
    if (!sessionId) {
      return
    }

    setLoadingSession(true)

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/caosce-examiner-scoring/sessions/${sessionId}`,
          {
            headers:
              getHeaders(),
          }
        )

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
        response,
        data,
        'Unable to load the Procedure station session.'
      )

      setActiveSession(
        data
      )

      setExaminerComments(
        data?.examinerComments ||
        ''
      )

      setProcedureResult(
        String(
          data?.status || ''
        ).toLowerCase() ===
          'completed'
          ? data
          : null
      )

      if (
        loadScoringChecklist &&
        String(
          data?.status || ''
        ).toLowerCase() ===
          'inprogress'
      ) {
        await loadChecklist(
          sessionId
        )
      } else {
        setChecklist([])
      }
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setLoadingSession(false)
    }
  }

  // =========================================================
  // START / RESUME PROCEDURE SESSION
  // =========================================================

  async function startSession(
    candidate
  ) {
    if (!candidate?.sessionId) {
      return
    }

    setStartingSessionId(
      candidate.sessionId
    )

    setError('')
    setMessage('')

    setProcedureResult(null)

    // The start endpoint validates the current exam status, assignment and owner.
    // A cached station status must not block a newly activated examination.
    try {
      const response =
        await fetch(
          `/api/caosce-examiner-scoring/sessions/${candidate.sessionId}/start`,
          {
            method:
              'POST',

            headers:
              getHeaders(),
          }
        )

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
        response,
        data,
        'Unable to start this Procedure station.'
      )

      setActiveSession(
        data
      )

      setChecklist([])

      setExaminerComments('')

      await loadChecklist(
        candidate.sessionId
      )

      setMessage(
        data?.resumed
          ? 'Procedure station resumed successfully.'
          : 'Procedure station started successfully.'
      )

      if (
        selectedStation
          ?.caosceStationId
      ) {
        await Promise.all([
          loadCandidates(
            selectedStation
              .caosceStationId
          ),

          loadStations(true),
        ])
      }
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setStartingSessionId(
        null
      )
    }
  }

  // =========================================================
  // OPEN COMPLETED RESULT
  // =========================================================

  async function viewCompletedSession(
    candidate
  ) {
    if (!candidate?.sessionId) {
      return
    }

    setChecklist([])

    setExaminerComments('')

    setProcedureResult(null)

    await loadSession(
      candidate.sessionId,
      false
    )
  }

  // =========================================================
  // LOAD PROCEDURE CHECKLIST
  // =========================================================

  async function loadChecklist(
    sessionId =
      activeSession?.id
  ) {
    if (!sessionId) {
      return
    }

    setLoadingChecklist(true)

    setError('')

    try {
      const response =
        await fetch(
          `/api/caosce-examiner-scoring/sessions/${sessionId}/checklist`,
          {
            headers:
              getHeaders(),
          }
        )

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
        response,
        data,
        'Unable to load the Procedure station checklist.'
      )

      const items =
        Array.isArray(
          data?.checklistItems
        )
          ? data.checklistItems
          : []

      setChecklist(
        items.map(
          (item) => ({
            ...item,

            // Keep an unscored item blank. A deliberate zero
            // from the examiner is different from "not scored".
            hasSavedScore:
              item.hasSavedScore === true,

            awardedMark:
              item.hasSavedScore
                ? String(item.awardedMark ?? 0)
                : '',

            criticalItemFailed:
              item.criticalItemFailed ===
              true,

            comment:
              item.comment ||
              '',
          })
        )
      )
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setLoadingChecklist(false)
    }
  }

  // =========================================================
  // UPDATE CHECKLIST ITEM
  // =========================================================

  function updateChecklistItem(
    itemId,
    field,
    value
  ) {
    setChecklist(
      (current) =>
        current.map(
          (item) =>
            item.id === itemId
              ? {
                  ...item,
                  [field]:
                    value,

                  // Any edit after a save makes the local row
                  // unsaved until it is posted again.
                  hasSavedScore:
                    false,
                }
              : item
        )
    )
  }

  // =========================================================
  // VALIDATE CHECKLIST ITEM
  // =========================================================

 function validateChecklistItem(item) {
  if (
    item.awardedMark === '' ||
    item.awardedMark === null ||
    item.awardedMark === undefined
  ) {
    return `Enter a score for "${item.criterion}".`
  }

  const mark =
    Number(item.awardedMark)

  const maximumMark =
    Number(item.maximumMark)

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
    return (
      'Critical failure can only be recorded against a critical checklist item.'
    )
  }

  return null
}
  // =========================================================
  // SAVE ONE CHECKLIST SCORE
  // =========================================================

  async function saveChecklistScore(
    item,
    showSuccess = true
  ) {
    if (!activeSession?.id) {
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

    const mark =
      Number(
        item.awardedMark
      )

    setSavingScoreId(
      item.id
    )

    setError('')

    if (showSuccess) {
      setMessage('')
    }

    try {
      const response =
        await fetch(
          `/api/caosce-examiner-scoring/sessions/${activeSession.id}/scores`,
          {
            method:
              'POST',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                caosceChecklistItemId:
                  item.id,

                awardedMark:
                  mark,

                criticalItemFailed:
                  Boolean(
                    item.criticalItemFailed
                  ),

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

      await ensureSuccess(
        response,
        data,
        `Unable to save "${item.criterion}".`
      )

      // Synchronize the row with the value actually stored
      // by the backend and mark it as saved.
      setChecklist(
        (current) =>
          current.map(
            (currentItem) =>
              currentItem.id === item.id
                ? {
                    ...currentItem,
                    hasSavedScore:
                      true,
                    awardedMark:
                      String(
                        data?.awardedMark ??
                        mark
                      ),
                    criticalItemFailed:
                      data?.criticalItemFailed ===
                      true,
                    comment:
                      data?.comment ??
                      currentItem.comment ??
                      '',
                  }
                : currentItem
          )
      )

      if (showSuccess) {
        setMessage(
          `Score saved for "${item.criterion}".`
        )
      }

      return true
    } catch (err) {
      setError(
        err.message
      )

      return false
    } finally {
      setSavingScoreId(
        null
      )
    }
  }

  // =========================================================
  // SAVE ALL CHECKLIST SCORES
  // =========================================================

  async function saveAllChecklistScores(
    showSuccess = true,
    draftOnly = false
  ) {
    if (!activeSession?.id) {
      return false
    }

    const itemsToSave = draftOnly
      ? checklist.filter(item => item.awardedMark !== '' && item.awardedMark != null)
      : checklist

    if (
      itemsToSave.length ===
      0
    ) {
      setError(
        'There are no checklist items to save.'
      )

      return false
    }

    for (
      const item of itemsToSave
    ) {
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
    }

    setSavingAllScores(true)

    setError('')

    if (showSuccess) {
      setMessage('')
    }

    try {
      for (
        const item of itemsToSave
      ) {
        const response =
          await fetch(
            `/api/caosce-examiner-scoring/sessions/${activeSession.id}/scores`,
            {
              method:
                'POST',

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
                    Boolean(
                      item.criticalItemFailed
                    ),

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

        await ensureSuccess(
          response,
          data,
          `Unable to save "${item.criterion}".`
        )
      }

      // Every row in the current checklist has now been
      // successfully persisted.
      setChecklist(
        (current) =>
          current.map(
            (item) => ({
              ...item,
              hasSavedScore:
                itemsToSave.some(saved => saved.id === item.id) || item.hasSavedScore,
            })
          )
      )

      if (showSuccess) {
        setMessage(
          draftOnly ? 'Draft scores saved. General comments will be saved on submission.' : 'All checklist scores saved successfully.'
        )
      }

      return true
    } catch (err) {
      setError(
        err.message
      )

      return false
    } finally {
      setSavingAllScores(false)
    }
  }

  // =========================================================
  // SUBMIT PROCEDURE STATION
  // =========================================================

  async function submitProcedureStation() {
    if (!activeSession?.id) {
      return
    }

    if (
      checklist.length ===
      0
    ) {
      setError(
        'The Procedure station does not contain any checklist items.'
      )

      return
    }

    for (
      const item of checklist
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

    const confirmed =
      window.confirm(
        'Submit this Procedure station?\n\nOnce submitted, the station will be marked Completed and the final result will be calculated.'
      )

    if (!confirmed) {
      return
    }

    setSubmittingSession(true)

    setError('')
    setMessage('')

    try {
      const saved =
        await saveAllChecklistScores(
          false
        )

      if (!saved) {
        return
      }

      const response =
        await fetch(
          `/api/caosce-examiner-scoring/sessions/${activeSession.id}/submit`,
          {
            method:
              'POST',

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

      const data =
        await readResponse(
          response
        )

      await ensureSuccess(
        response,
        data,
        'Unable to submit the Procedure station.'
      )

      setProcedureResult(
        data
      )

      setActiveSession(
        (current) => ({
          ...current,

          status:
            data?.status ||
            'Completed',

          score:
            data?.score,

          maximumScore:
            data?.maximumScore,

          percentageScore:
            data?.percentageScore,

          hasPassed:
            data?.hasPassed,

          completedAtUtc:
            data?.completedAtUtc,

          examinerComments:
            data?.examinerComments,
        })
      )

      setMessage(
        data?.message ||
        data?.Message ||
        'Procedure station submitted successfully.'
      )

      if (
        selectedStation
          ?.caosceStationId
      ) {
        await Promise.all([
          loadCandidates(
            selectedStation
              .caosceStationId
          ),

          loadStations(true),
        ])
      }
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setSubmittingSession(false)
    }
  }

  // =========================================================
  // STATION COUNTS
  // =========================================================

  const totalWaiting =
    useMemo(
      () =>
        stations.reduce(
          (
            total,
            station
          ) =>
            total +
            Number(
              station.waitingCandidates ??
              0
            ),
          0
        ),
      [stations]
    )

  const totalInProgress =
    useMemo(
      () =>
        stations.reduce(
          (
            total,
            station
          ) =>
            total +
            Number(
              station.inProgressCandidates ??
              0
            ),
          0
        ),
      [stations]
    )

  const totalCompleted =
    useMemo(
      () =>
        stations.reduce(
          (
            total,
            station
          ) =>
            total +
            Number(
              station.completedCandidates ??
              0
            ),
          0
        ),
      [stations]
    )

  // =========================================================
  // CHECKLIST TOTALS
  // =========================================================

  const checklistScore =
    useMemo(
      () =>
        checklist.reduce(
          (
            total,
            item
          ) => {
            const value =
              Number(
                item.awardedMark
              )

            return (
              total +
              (
                Number.isNaN(
                  value
                )
                  ? 0
                  : value
              )
            )
          },
          0
        ),
      [checklist]
    )

  const checklistMaximum =
    useMemo(
      () =>
        checklist.reduce(
          (
            total,
            item
          ) =>
            total +
            Number(
              item.maximumMark ??
              0
            ),
          0
        ),
      [checklist]
    )

  const checklistPercentage =
    checklistMaximum >
    0
      ? (
          (
            checklistScore /
            checklistMaximum
          ) *
          100
        ).toFixed(2)
      : '0.00'

  const hasCriticalFailure =
    useMemo(
      () =>
        checklist.some(
          (item) =>
            item.isCritical &&
            item.criticalItemFailed
        ),
      [checklist]
    )

  const scoredChecklistCount =
    useMemo(
      () =>
        checklist.filter(
          (item) =>
            item.awardedMark !== '' &&
            item.awardedMark !== null &&
            item.awardedMark !== undefined
        ).length,
      [checklist]
    )

  const savedChecklistCount =
    useMemo(
      () =>
        checklist.filter(
          (item) =>
            item.hasSavedScore === true
        ).length,
      [checklist]
    )

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function getInitials(
    name
  ) {
    if (!name) {
      return 'EX'
    }

    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(
        (part) =>
          part[0]
            ?.toUpperCase()
      )
      .join('')
  }

  function formatDateTime(
    value
  ) {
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

  function getStatusClass(
    status
  ) {
    return String(
      status ||
      'Pending'
    )
      .toLowerCase()
  }
// =========================================================
// QUICK SCORE OPTIONS
// =========================================================

function getQuickScoreOptions(maximumMark) {
  const max = Number(maximumMark)

  if (
    Number.isNaN(max) ||
    max <= 0
  ) {
    return [0]
  }

  // For normal checklist marks such as 1, 2, 3, 4, 5...
  // show every possible whole-number score.
  if (
    Number.isInteger(max) &&
    max <= 10
  ) {
    return Array.from(
      {
        length: max + 1,
      },
      (_, index) => index
    )
  }

  // For larger / decimal maximum marks,
  // provide sensible quick-selection points.
  const values = [
    0,
    max * 0.25,
    max * 0.5,
    max * 0.75,
    max,
  ]

  return [
    ...new Set(
      values.map(
        (value) =>
          Math.round(
            value * 100
          ) / 100
      )
    ),
  ]
}
  // =========================================================
  // LOGIN SCREEN
  // =========================================================

  if (
    !token ||
    !user
  ) {
    return (
      <div className="examiner-login-page">
        <div className="examiner-login-orb examiner-login-orb-one" />
        <div className="examiner-login-orb examiner-login-orb-two" />

        <div className="examiner-login-layout">
          <section className="examiner-login-intro">
            <div className="examiner-login-intro-content">
              <div className="examiner-login-heading-row">
                <div className="examiner-login-mini-logo">
                  EG
                </div>

                <span className="examiner-login-eyebrow">
                  ExamGuru
                </span>
              </div>

              <h1>
                Examiner
                <span>
                  Portal
                </span>
              </h1>

              <p className="examiner-login-lead">
                A secure workspace for CAOSCE Procedure
                station assessment, candidate management,
                and examiner scoring.
              </p>

              <div className="examiner-login-features">
                <div className="examiner-login-feature">
                  <div className="examiner-login-feature-icon">
                    ✓
                  </div>

                  <div>
                    <strong>
                      Assigned station access
                    </strong>

                    <span>
                      View your allocated Procedure stations
                      and candidate queues.
                    </span>
                  </div>
                </div>

                <div className="examiner-login-feature">
                  <div className="examiner-login-feature-icon">
                    ✓
                  </div>

                  <div>
                    <strong>
                      Secure candidate scoring
                    </strong>

                    <span>
                      Start, resume and complete candidate
                      assessments from one workspace.
                    </span>
                  </div>
                </div>

                <div className="examiner-login-feature">
                  <div className="examiner-login-feature-icon">
                    ✓
                  </div>

                  <div>
                    <strong>
                      Protected examiner access
                    </strong>

                    <span>
                      Access is restricted to authorised
                      examiners and administrators.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="examiner-login-system-label">
              ExamGuru · CAOSCE Assessment Platform
            </div>
          </section>

          <section className="examiner-login-form-side">
            <form
              className="examiner-login-card"
              onSubmit={login}
            >
              <div className="examiner-login-card-brand">
                <div className="examiner-login-logo">
                  EG
                </div>

                <h2>
                  Examiner Portal
                </h2>

                <span>
                  CAOSCE PROCEDURE SCORING
                </span>
              </div>

              <div className="examiner-login-welcome">
                <h3>
                  Welcome back
                </h3>

                <p>
                  Sign in with your authorised examiner
                  account to continue.
                </p>
              </div>

              {error && (
                <div className="examiner-login-error">
                  <span>
                    !
                  </span>

                  <p>
                    {error}
                  </p>
                </div>
              )}

              <div className="examiner-login-field">
                <label htmlFor="examiner-username">
                  Username
                </label>

                <div className="examiner-input-shell">
                  <div className="examiner-input-icon">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 21a8 8 0 0 0-16 0" />
                      <circle
                        cx="12"
                        cy="7"
                        r="4"
                      />
                    </svg>
                  </div>

                  <input
                    id="examiner-username"
                    type="text"
                    value={username}
                    onChange={
                      (event) =>
                        setUsername(
                          event.target.value
                        )
                    }
                    autoComplete="username"
                    placeholder="Enter your username"
                    required
                  />
                </div>
              </div>

              <div className="examiner-login-field">
                <label htmlFor="examiner-password">
                  Password
                </label>

                <div className="examiner-input-shell">
                  <div className="examiner-input-icon">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect
                        x="4"
                        y="10"
                        width="16"
                        height="11"
                        rx="2"
                      />

                      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    </svg>
                  </div>

                  <input
                    id="examiner-password"
                    type="password"
                    value={password}
                    onChange={
                      (event) =>
                        setPassword(
                          event.target.value
                        )
                    }
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="examiner-login-button"
                disabled={loggingIn}
              >
                {loggingIn ? (
                  <>
                    <span className="examiner-login-spinner" />

                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in

                    <span className="login-arrow">
                      →
                    </span>
                  </>
                )}
              </button>

              <div className="examiner-login-security">
                <span className="security-dot" />

                <span>
                  Secure authenticated access
                </span>
              </div>

              <div className="examiner-login-role-note">
                <span>
                  Examiner
                </span>

                <i />

                <span>
                  Administrator
                </span>

                <i />

                <span>
                  Authorised access only
                </span>
              </div>
            </form>
          </section>
        </div>
      </div>
    )
  }

  // =========================================================
  // ACCESS DENIED
  // =========================================================

  if (!hasPortalAccess) {
    return (
      <div className="examiner-login-page">
        <div className="examiner-login-layout">
          <section className="examiner-login-form-side">
            <div className="examiner-login-card">
              <div className="examiner-login-welcome">
                <h2>
                  Access denied
                </h2>

                <p>
                  Your account does not have permission to
                  use the CAOSCE Examiner Portal.
                </p>
              </div>

              <button
                type="button"
                className="examiner-login-button"
                onClick={logout}
              >
                Sign out
              </button>
            </div>
          </section>
        </div>
      </div>
    )
  }

  // =========================================================
  // SHARED TOP BAR
  // =========================================================

  function renderTopBar() {
    return (
      <header className="examiner-topbar">
        <div className="topbar-brand">
          <div className="brand-mark small">
            EG
          </div>

          <div>
            <strong>
              CAOSCE Examiner Portal
            </strong>

            <span>
              Procedure Scoring
            </span>
          </div>
        </div>

        <div className="topbar-user">
          <div className="user-avatar">
            {getInitials(
              user.fullName
            )}
          </div>

          <div>
            <strong>
              {user.fullName}
            </strong>

            <span>
              {roles.join(', ')}
            </span>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={logout}
          >
            Sign out
          </button>
        </div>
      </header>
    )
  }

  // =========================================================
  // ACTIVE PROCEDURE SCORING SCREEN
  // =========================================================

  if (activeSession) {
    const completed =
      String(
        activeSession.status ||
        ''
      ).toLowerCase() ===
      'completed'

    if (!completed) {
      const busy = pauseState.paused || submittingSession || savingAllScores || Boolean(savingScoreId)
      const leaveAssessment = () => {
        const unsaved = checklist.some(item => !item.hasSavedScore && (item.awardedMark !== '' || item.comment || item.criticalItemFailed)) || examinerComments.trim()
        if (unsaved && !window.confirm('Leave this assessment? Unsaved marks and general comments will be lost. Saved scores remain available when you resume.')) return
        closeSession()
      }
      return <ProcedureAssessment
        header={<>{renderTopBar()}<PauseNotice state={pauseState} /></>} session={activeSession} checklist={checklist}
        loading={loadingChecklist} busy={busy} error={error} message={message}
        score={checklistScore} maximum={checklistMaximum} percentage={checklistPercentage}
        scored={scoredChecklistCount} saved={savedChecklistCount} criticalFailure={hasCriticalFailure}
        comments={examinerComments} onComments={setExaminerComments}
        onChange={updateChecklistItem} options={getQuickScoreOptions}
        onBack={leaveAssessment} onSave={() => saveAllChecklistScores(true, true)}
        onSubmit={submitProcedureStation}
      />
    }

    const result =
      procedureResult ||
      activeSession

    return (
      <div className="examiner-portal">
        {renderTopBar()}

        <main className="examiner-main">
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

          {loadingSession ? (
            <div className="empty-state">
              Loading Procedure session...
            </div>
          ) : (
            <>
              <section className="page-heading">
                <div>
                  <span className="eyebrow">
                    Procedure Station
                  </span>

                  <h1>
                    Station {activeSession.stationNumber}:{' '}
                    {activeSession.stationName}
                  </h1>

                  <p>
                    {activeSession.examinationName}
                    {' · '}
                    {activeSession.examinationCode}
                  </p>
                </div>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeSession}
                >
                  Back to candidates
                </button>
              </section>

              <section className="summary-grid">
                <article className="summary-card">
                  <span>
                    Candidate
                  </span>

                  <strong>
                    {activeSession.candidateName}
                  </strong>

                  <small>
                    {activeSession.examinationNumber}
                  </small>
                </article>

                <article className="summary-card">
                  <span>
                    Station
                  </span>

                  <strong>
                    {activeSession.stationCode}
                  </strong>

                  <small>
                    Station {activeSession.stationNumber}
                  </small>
                </article>

                <article className="summary-card">
                  <span>
                    Duration
                  </span>

                  <strong>
                    {activeSession.durationMinutes} min
                  </strong>
                </article>

                <article className="summary-card">
                  <span>
                    Status
                  </span>

                  <strong>
                    {activeSession.status}
                  </strong>
                </article>
              </section>

              {activeSession.examinerInstructions && (
                <section className="content-card">
                  <span className="eyebrow">
                    Examiner Instructions
                  </span>

                  <h2>
                    Station guidance
                  </h2>

                  <p className="instruction-text">
                    {activeSession.examinerInstructions}
                  </p>
                </section>
              )}

              {completed ? (
                <section className="content-card procedure-result-card">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">
                        Assessment Complete
                      </span>

                      <h2>
                        Procedure Station Result
                      </h2>

                      <p className="muted-text">
                        This Procedure station has been completed.
                      </p>
                    </div>

                    <span
                      className={`status-badge ${
                        result.hasPassed
                          ? 'completed'
                          : 'failed'
                      }`}
                    >
                      {result.hasPassed
                        ? 'PASSED'
                        : 'FAILED'}
                    </span>
                  </div>

                  <section className="summary-grid">
                    <article className="summary-card">
                      <span>
                        Final Score
                      </span>

                      <strong>
                        {result.score ?? 0}
                        {' / '}
                        {result.maximumScore ?? 0}
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Percentage
                      </span>

                      <strong>
                        {result.percentageScore ?? 0}%
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Result
                      </span>

                      <strong>
                        {result.hasPassed
                          ? 'Passed'
                          : 'Failed'}
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Completed
                      </span>

                      <strong>
                        {formatDateTime(
                          result.completedAtUtc
                        )}
                      </strong>
                    </article>
                  </section>

                  {result.examinerComments && (
                    <div className="result-comments">
                      <span>
                        Examiner Comments
                      </span>

                      <p>
                        {result.examinerComments}
                      </p>
                    </div>
                  )}

                  <div className="submission-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={closeSession}
                    >
                      Return to Candidate Queue
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <section className="summary-grid">
                    <article className="summary-card">
                      <span>
                        Current Score
                      </span>

                      <strong>
                        {checklistScore}
                        {' / '}
                        {checklistMaximum}
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Percentage
                      </span>

                      <strong>
                        {checklistPercentage}%
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Scored / Saved
                      </span>

                      <strong>
                        {scoredChecklistCount}
                        {' / '}
                        {savedChecklistCount}
                        {' of '}
                        {checklist.length}
                      </strong>
                    </article>

                    <article className="summary-card">
                      <span>
                        Critical Failure
                      </span>

                      <strong>
                        {hasCriticalFailure
                          ? 'Yes'
                          : 'No'}
                      </strong>
                    </article>
                  </section>

                  {hasCriticalFailure && (
                    <div className="alert error">
                      A critical checklist failure has been recorded.
                      The candidate cannot pass this Procedure station
                      while the critical failure remains recorded.
                    </div>
                  )}

                  <section className="content-card">
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">
                          Procedure Assessment
                        </span>

                        <h2>
                          Scoring Checklist
                        </h2>

                        <p className="muted-text">
                          Score every active criterion before submitting
                          the Procedure station.
                        </p>
                      </div>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                          saveAllChecklistScores()
                        }
                        disabled={
                          savingAllScores ||
                          Boolean(
                            savingScoreId
                          ) ||
                          loadingChecklist
                        }
                      >
                        {savingAllScores
                          ? 'Saving...'
                          : 'Save All Scores'}
                      </button>
                    </div>

                    {loadingChecklist ? (
                      <div className="empty-state">
                        Loading checklist...
                      </div>
                    ) : checklist.length ===
                      0 ? (
                      <div className="empty-state">
                        <h3>
                          No checklist items
                        </h3>

                        <p>
                          This Procedure station does not contain
                          any active checklist items.
                        </p>
                      </div>
                    ) : (
                      <div className="procedure-checklist">
                        {checklist.map(
                          (
                            item,
                            index
                          ) => {
                            const saving =
                              savingScoreId ===
                              item.id

                            return (
                              <article
                                className={`checklist-item ${
                                  item.criticalItemFailed
                                    ? 'critical-failed'
                                    : ''
                                }`}
                                key={item.id}
                              >
                                <div className="checklist-item-heading">
                                  <div className="checklist-number">
                                    {item.displayOrder ??
                                      index + 1}
                                  </div>

                                  <div className="checklist-title">
                                    <h3>
                                      {item.criterion}
                                    </h3>

                                    {item.description && (
                                      <p>
                                        {item.description}
                                      </p>
                                    )}
                                  </div>

                                  {item.isCritical && (
                                    <span className="critical-badge">
                                      Critical
                                    </span>
                                  )}

                                  <span
                                    className={
                                      item.hasSavedScore
                                        ? 'score-save-badge saved'
                                        : 'score-save-badge unsaved'
                                    }
                                  >
                                    {item.hasSavedScore
                                      ? 'Saved'
                                      : 'Unsaved'}
                                  </span>

                                  <div className="checklist-max">
                                    Max {item.maximumMark}
                                  </div>
                                </div>

                                <div className="checklist-fields">
                                  <div className="score-field">
  <div className="score-field-heading">
    <label>
      Awarded Mark
    </label>

    <span className="score-maximum-label">
      Maximum {item.maximumMark}
    </span>
  </div>

  <div className="quick-score-options">
    {getQuickScoreOptions(
      item.maximumMark
    ).map(
      (scoreOption) => {
        const selected =
          Number(
            item.awardedMark
          ) ===
          Number(
            scoreOption
          )

        return (
          <button
            type="button"
            key={scoreOption}
            className={
              selected
                ? 'quick-score-button selected'
                : 'quick-score-button'
            }
            onClick={() =>
              updateChecklistItem(
                item.id,
                'awardedMark',
                String(
                  scoreOption
                )
              )
            }
            disabled={
              savingAllScores ||
              submittingSession
            }
          >
            {scoreOption}
          </button>
        )
      }
    )}
  </div>

  <div className="manual-score-row">
    <span>
      Or enter manually
    </span>

    <div className="score-input-row">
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
        onChange={
          (event) =>
            updateChecklistItem(
              item.id,
              'awardedMark',
              event.target.value
            )
        }
      />

      <strong>
        / {item.maximumMark}
      </strong>
    </div>
  </div>
</div>

                                  {item.isCritical && (
                                    <label className="critical-check">
                                      <input
                                        type="checkbox"
                                        checked={
                                          item.criticalItemFailed
                                        }
                                        onChange={
                                          (event) =>
                                            updateChecklistItem(
                                              item.id,
                                              'criticalItemFailed',
                                              event.target.checked
                                            )
                                        }
                                      />

                                      <span>
                                        Critical item failed
                                      </span>
                                    </label>
                                  )}
                                </div>

                                <div className="checklist-comment">
                                  <label>
                                    Comment
                                  </label>

                                  <textarea
                                    rows="2"
                                    value={
                                      item.comment
                                    }
                                    onChange={
                                      (event) =>
                                        updateChecklistItem(
                                          item.id,
                                          'comment',
                                          event.target.value
                                        )
                                    }
                                    placeholder="Optional scoring comment..."
                                  />
                                </div>

                                <div className="checklist-actions">
                                  <button
                                    type="button"
                                    className="secondary-button compact"
                                    disabled={
                                      saving ||
                                      savingAllScores ||
                                      submittingSession
                                    }
                                    onClick={() =>
                                      saveChecklistScore(
                                        item
                                      )
                                    }
                                  >
                                    {saving
                                      ? 'Saving...'
                                      : 'Save Criterion'}
                                  </button>
                                </div>
                              </article>
                            )
                          }
                        )}
                      </div>
                    )}
                  </section>

                  {checklist.length > 0 && (
                    <section className="content-card">
                      <div className="section-heading">
                        <div>
                          <span className="eyebrow">
                            Final Submission
                          </span>

                          <h2>
                            Complete Procedure Station
                          </h2>

                          <p className="muted-text">
                            Review the scores before completing
                            this candidate's Procedure station.
                          </p>
                        </div>
                      </div>

                      <div className="examiner-comments-field">
                        <label>
                          Examiner Comments
                        </label>

                        <textarea
                          rows="5"
                          value={
                            examinerComments
                          }
                          onChange={
                            (event) =>
                              setExaminerComments(
                                event.target.value
                              )
                          }
                          placeholder="Optional overall observations about the candidate's performance..."
                        />
                      </div>

                      <div className="summary-grid">
                        <article className="summary-card">
                          <span>
                            Final Score
                          </span>

                          <strong>
                            {checklistScore}
                            {' / '}
                            {checklistMaximum}
                          </strong>
                        </article>

                        <article className="summary-card">
                          <span>
                            Percentage
                          </span>

                          <strong>
                            {checklistPercentage}%
                          </strong>
                        </article>

                        <article className="summary-card">
                          <span>
                            Critical Failure
                          </span>

                          <strong>
                            {hasCriticalFailure
                              ? 'Yes'
                              : 'No'}
                          </strong>
                        </article>

                        <article className="summary-card">
                          <span>
                            Criteria
                          </span>

                          <strong>
                            {checklist.length}
                          </strong>
                        </article>
                      </div>

                      <div className="submission-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            saveAllChecklistScores()
                          }
                          disabled={
                            savingAllScores ||
                            Boolean(
                              savingScoreId
                            ) ||
                            submittingSession
                          }
                        >
                          {savingAllScores
                            ? 'Saving Scores...'
                            : 'Save Scores'}
                        </button>

                        <button
                          type="button"
                          className="primary-button"
                          onClick={
                            submitProcedureStation
                          }
                          disabled={
                            submittingSession ||
                            savingAllScores ||
                            Boolean(
                              savingScoreId
                            ) ||
                            loadingChecklist
                          }
                        >
                          {submittingSession
                            ? 'Submitting...'
                            : 'Submit Procedure Station'}
                        </button>
                      </div>
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    )
  }

  // =========================================================
  // STATION CANDIDATE QUEUE
  // =========================================================

  if (selectedStation) {
    return (
      <div className="examiner-portal">
        {renderTopBar()}

        <main className="examiner-main">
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

          <section className="page-heading">
            <div>
              <span className="eyebrow">
                Candidate Queue
              </span>

              <h1>
                Station {selectedStation.stationNumber}:{' '}
                {selectedStation.stationName}
              </h1>

              <p>
                {selectedStation.examinationName}
                {' · '}
                {selectedStation.examinationCode}
              </p>
            </div>

            <div className="page-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  Promise.all([
                    loadCandidates(selectedStation.caosceStationId),
                    loadStations(true),
                  ])
                }
                disabled={
                  loadingCandidates
                }
              >
                {loadingCandidates
                  ? 'Refreshing...'
                  : 'Refresh'}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={closeStation}
              >
                Back
              </button>
            </div>
          </section>

          <section className="summary-grid">
            <article className="summary-card">
              <span>
                Waiting
              </span>

              <strong>
                {selectedStation.waitingCandidates ?? 0}
              </strong>
            </article>

            <article className="summary-card">
              <span>
                In Progress
              </span>

              <strong>
                {selectedStation.inProgressCandidates ?? 0}
              </strong>
            </article>

            <article className="summary-card">
              <span>
                Completed
              </span>

              <strong>
                {selectedStation.completedCandidates ?? 0}
              </strong>
            </article>

            <article className="summary-card">
              <span>
                Maximum Score
              </span>

              <strong>
                {selectedStation.maximumScore ?? 0}
              </strong>
            </article>
          </section>

          {selectedStation.examinerInstructions && (
            <section className="content-card">
              <span className="eyebrow">
                Examiner Instructions
              </span>

              <h2>
                Station guidance
              </h2>

              <p className="instruction-text">
                {selectedStation.examinerInstructions}
              </p>
            </section>
          )}

          <section className="content-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  Procedure Candidates
                </span>

                <h2>
                  Candidate sessions
                </h2>
              </div>

              <div className="candidate-search-shell">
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
                  placeholder="Search name, examination no. or registration no."
                  aria-label="Search candidates"
                />
              </div>
            </div>

            {loadingCandidates ? (
              <div className="empty-state">
                Loading candidates...
              </div>
            ) : candidates.length ===
              0 ? (
              <div className="empty-state">
                <h3>
                  No candidate sessions
                </h3>

                <p>
                  No candidates have been allocated
                  to this Procedure station.
                </p>
              </div>
            ) : filteredCandidates.length ===
              0 ? (
              <div className="empty-state">
                <h3>
                  No matching candidate
                </h3>

                <p>
                  No candidate matches
                  "{candidateSearch}".
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>
                        Candidate
                      </th>

                      <th>
                        Examination No.
                      </th>

                      <th>
                        Registration
                      </th>

                      <th>
                        Status
                      </th>

                      <th>
                        Examiner
                      </th>

                      <th>
                        Started
                      </th>

                      <th>
                        Score
                      </th>

                      <th>
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredCandidates.map(
                      (candidate) => {
                        const status =
                          String(
                            candidate.status ||
                            ''
                          ).toLowerCase()

                        const pending =
                          status ===
                          'pending'

                        const inProgress =
                          status ===
                          'inprogress'

                        const completed =
                          status ===
                          'completed'

                        const busy =
                          startingSessionId ===
                          candidate.sessionId

                        const ownedByCurrentUser =
                          candidate
                            .examinerUserId &&
                          user?.id &&
                          String(
                            candidate
                              .examinerUserId
                          ) ===
                            String(
                              user.id
                            )

                        return (
                          <tr
                            key={
                              candidate.sessionId
                            }
                          >
                            <td>
                              <strong>
                                {candidate.candidateName}
                              </strong>
                            </td>

                            <td>
                              {candidate.examinationNumber}
                            </td>

                            <td>
                              {candidate.registrationNumber ||
                                '—'}
                            </td>

                            <td>
                              <span
                                className={`status-badge ${getStatusClass(
                                  candidate.status
                                )}`}
                              >
                                {candidate.status}
                              </span>
                            </td>

                            <td>
                              {candidate.examinerName ||
                                'Unclaimed'}
                            </td>

                            <td>
                              {formatDateTime(
                                candidate.startedAtUtc
                              )}
                            </td>

                            <td>
                              {completed
                                ? `${candidate.score ?? 0} / ${candidate.maximumScore ?? 0}`
                                : '—'}
                            </td>

                            <td>
                              {pending && (
                                <button
                                  type="button"
                                  className="primary-button compact"
                                  onClick={() =>
                                    startSession(
                                      candidate
                                    )
                                  }
                                  disabled={busy}
                                >
                                  {busy
                                    ? 'Starting...'
                                    : 'Start'}
                                </button>
                              )}

                              {inProgress && (
  <>
    {ownedByCurrentUser ? (
      <button
        type="button"
        className="primary-button compact"
        onClick={() =>
          startSession(
            candidate
          )
        }
        disabled={busy}
      >
        {busy
          ? 'Opening...'
          : 'Resume'}
      </button>
    ) : (
      <span className="candidate-in-use">
        <span className="candidate-in-use-dot" />

        {candidate.examinerName
          ? `In use by ${candidate.examinerName}`
          : 'In use'}
      </span>
    )}
  </>
)}

                              {completed && (
                                <button
                                  type="button"
                                  className="secondary-button compact"
                                  onClick={() =>
                                    viewCompletedSession(
                                      candidate
                                    )
                                  }
                                >
                                  View Result
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>
    )
  }

  // =========================================================
  // MAIN EXAMINER DASHBOARD
  // =========================================================

  if (workspace === 'research') {
    return (
      <div className="examiner-portal">
        {renderTopBar()}
        <ResearchProjects token={token} onBack={() => setWorkspace('procedure')} />
      </div>
    )
  }

  return (
    <div className="examiner-portal">
      {renderTopBar()}

      <main className="examiner-main">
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

        <section className="page-heading">
          <div>
            <span className="eyebrow">
              Examiner Workspace
            </span>

            <h1>
              Procedure Stations
            </h1>

            <p>
              Select an assigned station to view candidates
              and begin Procedure scoring.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="primary-button" onClick={() => setWorkspace('research')}>
              Research Project Scoring
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => loadStations()}
              disabled={loadingStations}
            >
              {loadingStations ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </section>

        <section className="summary-grid">
          <article className="summary-card">
            <span>
              Assigned Stations
            </span>

            <strong>
              {stations.length}
            </strong>
          </article>

          <article className="summary-card">
            <span>
              Waiting Candidates
            </span>

            <strong>
              {totalWaiting}
            </strong>
          </article>

          <article className="summary-card">
            <span>
              In Progress
            </span>

            <strong>
              {totalInProgress}
            </strong>
          </article>

          <article className="summary-card">
            <span>
              Completed
            </span>

            <strong>
              {totalCompleted}
            </strong>
          </article>
        </section>

        <section className="content-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                Assigned Work
              </span>

              <h2>
                My Procedure stations
              </h2>
            </div>
          </div>

          {loadingStations &&
          stations.length ===
            0 ? (
            <div className="empty-state">
              Loading assigned stations...
            </div>
          ) : stations.length ===
            0 ? (
            <div className="empty-state">
              <h3>
                No Procedure stations assigned
              </h3>

              <p>
                You currently do not have any active
                CAOSCE Procedure station assignments.
              </p>
            </div>
          ) : (
            <div className="station-grid">
              {stations.map(
                (station) => (
                  <article
                    className="station-card"
                    key={
                      station.assignmentId
                    }
                  >
                    <div className="station-card-heading">
                      <div className="station-number">
                        {station.stationNumber}
                      </div>

                      <span
                        className={`status-badge ${getStatusClass(
                          station.examinationStatus
                        )}`}
                      >
                        {station.examinationStatus}
                      </span>
                    </div>

                    <span className="eyebrow">
                      {station.examinationCode}
                    </span>

                    <h3>
                      {station.stationName}
                    </h3>

                    <p>
                      {station.examinationName}
                    </p>

                    <div className="station-meta-grid">
                      <div>
                        <span>
                          Duration
                        </span>

                        <strong>
                          {station.durationMinutes}{' '}
                          min
                        </strong>
                      </div>

                      <div>
                        <span>
                          Maximum Score
                        </span>

                        <strong>
                          {station.maximumScore ??
                            0}
                        </strong>
                      </div>
                    </div>

                    <div className="queue-summary">
                      <span>
                        <strong>
                          {station.waitingCandidates ??
                            0}
                        </strong>

                        Waiting
                      </span>

                      <span>
                        <strong>
                          {station.inProgressCandidates ??
                            0}
                        </strong>

                        In Progress
                      </span>

                      <span>
                        <strong>
                          {station.completedCandidates ??
                            0}
                        </strong>

                        Completed
                      </span>
                    </div>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={() =>
                        openStation(
                          station
                        )
                      }
                    >
                      Open Candidate Queue
                    </button>
                  </article>
                )
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default App