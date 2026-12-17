import CaosceResults from './pages/CaosceResults'
import CaosceDashboard from './pages/CaosceDashboard'
import { useEffect, useMemo, useState } from 'react'
import './App.css'

import Administration from './pages/Administration'
import Examinations from './pages/Examinations'
import ExaminationPeriods from './pages/ExaminationPeriods'
import Candidates from './pages/Candidates'
import Questions from './pages/Questions'
import Results from './pages/Results'
import CaosceExaminations from './pages/CaosceExaminations'
import CaosceQuestions from './pages/CaosceQuestions'
import CaosceResearchProjects from './pages/CaosceResearchProjects'

function App() {
  const [token, setToken] = useState(
    localStorage.getItem('adminToken') || ''
  )

  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('adminUser')
    return saved ? JSON.parse(saved) : null
  })

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const [sessions, setSessions] = useState([])

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [activeSection, setActiveSection] =
    useState('dashboard')

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false)

  // =========================================================
  // EXTRA TIME
  // =========================================================

  const [selectedSession, setSelectedSession] =
    useState(null)

  const [extraMinutes, setExtraMinutes] =
    useState('')

  const [extraTimeReason, setExtraTimeReason] =
    useState('')

  const [grantingTime, setGrantingTime] =
    useState(false)

  // =========================================================
  // EXAMINATION RESET / LIVE MONITORING
  // =========================================================

  const [resetSession, setResetSession] =
    useState(null)

  const [resetExamination, setResetExamination] =
    useState(null)

  const [resetReason, setResetReason] =
    useState('')

  const [resetting, setResetting] =
    useState(false)

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadSessions()
    }
  }, [token])

  // =========================================================
  // LIVE MONITORING AUTO REFRESH
  // =========================================================

  useEffect(() => {
    if (
      !token ||
      activeSection !== 'sessions'
    ) {
      return
    }

    const interval =
      window.setInterval(
        () => {
          loadSessions(true)
        },
        10000
      )

    return () =>
      window.clearInterval(interval)
  }, [token, activeSection])

  // =========================================================
  // LOGIN
  // =========================================================

  async function login(event) {
    event.preventDefault()

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        '/api/auth/login',
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify({
            username,
            password,
          }),
        }
      )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to sign in.'
          )
        )
      }

      const roles =
        data?.user?.roles || []

      const allowed =
        roles.includes(
          'SuperAdministrator'
        ) ||
        roles.includes(
          'CentreAdministrator'
        ) ||
        roles.includes(
          'Invigilator'
        ) ||
        roles.includes(
          'QuestionManager'
        ) ||
        roles.includes(
          'Moderator'
        )

      if (!allowed) {
        throw new Error(
          'This account does not have permission to use the Admin Portal.'
        )
      }

      localStorage.setItem(
        'adminToken',
        data.accessToken
      )

      localStorage.setItem(
        'adminUser',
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
      setLoading(false)
    }
  }

  // =========================================================
  // LOAD SESSIONS
  //
  // background = true prevents the Live Sessions page from
  // flashing "Loading..." every 10 seconds.
  // =========================================================

  async function loadSessions(
    background = false
  ) {
    const currentToken =
      localStorage.getItem(
        'adminToken'
      )

    if (!currentToken) {
      return
    }

    if (!background) {
      setLoading(true)
    }

    setError('')

    try {
      const response =
        await fetch(
          '/api/examination-sessions',
          {
            headers: {
              Authorization:
                `Bearer ${currentToken}`,
            },
          }
        )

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
          'You do not have permission to view examination sessions.'
        )
      }

      const data =
        await readResponse(
          response
        )

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to load examination sessions.'
          )
        )
      }

      setSessions(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      if (!background) {
        setLoading(false)
      }
    }
  }

  // =========================================================
  // GRANT EXTRA TIME
  // =========================================================

  function openExtraTime(
    session
  ) {
    setSelectedSession(
      session
    )

    setExtraMinutes('')
    setExtraTimeReason('')

    setError('')
    setMessage('')
  }

  function closeExtraTime() {
    setSelectedSession(
      null
    )

    setExtraMinutes('')
    setExtraTimeReason('')
  }

  async function grantExtraTime(
    event
  ) {
    event.preventDefault()

    if (
      !selectedSession?.id
    ) {
      return
    }

    const minutes =
      Number(
        extraMinutes
      )

    if (
      !Number.isInteger(
        minutes
      ) ||
      minutes <= 0
    ) {
      setError(
        'Enter a valid number of extra minutes.'
      )

      return
    }

    setGrantingTime(
      true
    )

    setError('')
    setMessage('')

    try {
      const currentToken =
        localStorage.getItem(
          'adminToken'
        )

      const response =
        await fetch(
          `/api/examination-sessions/${selectedSession.id}/grant-extra-time`,
          {
            method:
              'PATCH',

            headers: {
              Authorization:
                `Bearer ${currentToken}`,

              'Content-Type':
                'application/json',
            },

            body:
              JSON.stringify({
                minutes,

                reason:
                  extraTimeReason
                    .trim() ||
                  null,
              }),
          }
        )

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
          'You are not permitted to grant extra examination time.'
        )
      }

      const data =
        await readResponse(
          response
        )

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to grant extra examination time.'
          )
        )
      }

      setMessage(
        `${data.extraMinutes ?? minutes} extra minute(s) granted successfully.`
      )

      closeExtraTime()

      await loadSessions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setGrantingTime(
        false
      )
    }
  }

  // =========================================================
  // RESET ONE CANDIDATE SESSION
  // =========================================================

  function openResetSession(
    session
  ) {
    setResetSession(
      session
    )

    setResetExamination(
      null
    )

    setResetReason('')

    setError('')
    setMessage('')
  }

  function closeReset() {
    setResetSession(
      null
    )

    setResetExamination(
      null
    )

    setResetReason('')
  }

  async function resetOneSession(
    event
  ) {
    event.preventDefault()

    if (
      !resetSession?.id
    ) {
      return
    }

    const reason =
      resetReason.trim()

    if (!reason) {
      setError(
        'A reason is required before resetting an examination.'
      )

      return
    }

    const confirmed =
      window.confirm(
        `Reset the examination for ${resetSession.candidateName}?\n\n` +
        'The candidate\'s saved answers will be cleared and the examination timer will restart.'
      )

    if (!confirmed) {
      return
    }

    setResetting(
      true
    )

    setError('')
    setMessage('')

    try {
      const currentToken =
        localStorage.getItem(
          'adminToken'
        )

      const response =
        await fetch(
          `/api/examination-sessions/${resetSession.id}/reset`,
          {
            method:
              'POST',

            headers: {
              Authorization:
                `Bearer ${currentToken}`,

              'Content-Type':
                'application/json',
            },

            body:
              JSON.stringify({
                reason,
              }),
          }
        )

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
          'You are not permitted to reset this examination session.'
        )
      }

      const data =
        await readResponse(
          response
        )

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to reset examination session.'
          )
        )
      }

      const candidateName =
        data?.candidateName ||
        resetSession
          .candidateName

      closeReset()

      setMessage(
        `${candidateName}'s examination was reset successfully.`
      )

      await loadSessions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setResetting(
        false
      )
    }
  }

  // =========================================================
  // RESET ALL ACTIVE CANDIDATES FOR AN EXAMINATION
  // =========================================================

  function openResetExamination(
    session
  ) {
    if (!canResetAll()) {
      setError(
        'Only a Super Administrator or Centre Administrator can reset an entire examination.'
      )

      return
    }

    setResetExamination({
      examinationId:
        session.examinationId,

      examinationName:
        session.examinationName,
    })

    setResetSession(
      null
    )

    setResetReason('')

    setError('')
    setMessage('')
  }

  async function resetAllSessions(
    event
  ) {
    event.preventDefault()

    if (
      !resetExamination
        ?.examinationId
    ) {
      return
    }

    const reason =
      resetReason.trim()

    if (!reason) {
      setError(
        'A reason is required before resetting an examination.'
      )

      return
    }

    const confirmed =
      window.confirm(
        `RESET ALL active candidates taking "${resetExamination.examinationName}"?\n\n` +
        'This will clear their saved answers and restart their examination timers.\n\n' +
        'Use this only for an approved centre-wide incident.'
      )

    if (!confirmed) {
      return
    }

    setResetting(
      true
    )

    setError('')
    setMessage('')

    try {
      const currentToken =
        localStorage.getItem(
          'adminToken'
        )

      const response =
        await fetch(
          `/api/examination-sessions/reset-examination/${resetExamination.examinationId}`,
          {
            method:
              'POST',

            headers: {
              Authorization:
                `Bearer ${currentToken}`,

              'Content-Type':
                'application/json',
            },

            body:
              JSON.stringify({
                reason,
              }),
          }
        )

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
          'You are not permitted to reset an entire examination.'
        )
      }

      const data =
        await readResponse(
          response
        )

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to reset examination sessions.'
          )
        )
      }

      const count =
        data?.resetSessions ??
        0

      closeReset()

      setMessage(
        `${count} active examination session(s) reset successfully.`
      )

      await loadSessions()
    } catch (err) {
      setError(
        err.message
      )
    } finally {
      setResetting(
        false
      )
    }
  }

  // =========================================================
  // NAVIGATION
  // =========================================================

  function goToSection(
    section
  ) {
    setActiveSection(
      section
    )

    setMobileMenuOpen(
      false
    )

    setError('')
    setMessage('')
  }

  // =========================================================
  // LOGOUT
  // =========================================================

  function logout() {
    localStorage.removeItem(
      'adminToken'
    )

    localStorage.removeItem(
      'adminUser'
    )

    setToken('')
    setUser(null)

    setSessions([])

    setSelectedSession(
      null
    )

    setResetSession(
      null
    )

    setResetExamination(
      null
    )

    setResetReason('')

    setActiveSection(
      'dashboard'
    )

    setMessage('')
    setError('')
  }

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

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function formatDate(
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

  function getRemainingSeconds(
    session
  ) {
    if (
      session.status !==
        'InProgress' ||
      !session.expiresAtUtc
    ) {
      return 0
    }

    const expiresAt =
      new Date(
        session.expiresAtUtc
      ).getTime()

    return Math.max(
      0,
      Math.floor(
        (
          expiresAt -
          Date.now()
        ) / 1000
      )
    )
  }

  function isSessionExpired(
    session
  ) {
    if (
      session.status !==
      'InProgress'
    ) {
      return false
    }

    if (
      typeof session.isExpired ===
        'boolean' &&
      session.isExpired
    ) {
      return true
    }

    return (
      getRemainingSeconds(
        session
      ) <= 0
    )
  }

  function formatRemaining(
    seconds
  ) {
    const safeSeconds =
      Math.max(
        0,
        Number(seconds) ||
          0
      )

    const hours =
      Math.floor(
        safeSeconds /
          3600
      )

    const minutes =
      Math.floor(
        (
          safeSeconds %
          3600
        ) / 60
      )

    const secs =
      safeSeconds % 60

    if (hours > 0) {
      return `${hours}h ${minutes}m`
    }

    if (minutes > 0) {
      return `${minutes}m ${secs}s`
    }

    return `${secs}s`
  }

  function getInitials(
    name
  ) {
    if (!name) {
      return 'AD'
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

  // =========================================================
  // LIVE MONITORING HELPERS
  // =========================================================

  function getLastActivityState(
    session
  ) {
    if (
      session.status !==
      'InProgress'
    ) {
      return {
        label:
          'Not Active',

        className:
          'offline',
      }
    }

    if (
      !session.lastActivityAtUtc
    ) {
      return {
        label:
          'Waiting',

        className:
          'unknown',
      }
    }

    const lastActivity =
      new Date(
        session.lastActivityAtUtc
      ).getTime()

    if (
      Number.isNaN(
        lastActivity
      )
    ) {
      return {
        label:
          'Unknown',

        className:
          'unknown',
      }
    }

    const secondsAgo =
      Math.max(
        0,
        Math.floor(
          (
            Date.now() -
            lastActivity
          ) / 1000
        )
      )

    if (
      secondsAgo <= 30
    ) {
      return {
        label:
          'Online',

        className:
          'online',
      }
    }

    if (
      secondsAgo <= 90
    ) {
      return {
        label:
          'Idle',

        className:
          'idle',
      }
    }

    return {
      label:
        'Disconnected',

      className:
        'offline',
    }
  }

  function formatActivityAge(
    value
  ) {
    if (!value) {
      return 'No activity yet'
    }

    const activity =
      new Date(
        value
      ).getTime()

    if (
      Number.isNaN(
        activity
      )
    ) {
      return 'Unknown'
    }

    const seconds =
      Math.max(
        0,
        Math.floor(
          (
            Date.now() -
            activity
          ) / 1000
        )
      )

    if (
      seconds < 60
    ) {
      return `${seconds}s ago`
    }

    const minutes =
      Math.floor(
        seconds / 60
      )

    if (
      minutes < 60
    ) {
      return `${minutes}m ago`
    }

    const hours =
      Math.floor(
        minutes / 60
      )

    return `${hours}h ago`
  }

  function canResetAll() {
    return (
      user?.roles?.includes(
        'SuperAdministrator'
      ) ||
      user?.roles?.includes(
        'CentreAdministrator'
      )
    )
  }

  // =========================================================
  // SESSION GROUPS
  // =========================================================

  const inProgressSessions =
    useMemo(
      () =>
        sessions.filter(
          (session) =>
            session.status ===
              'InProgress' &&
            !isSessionExpired(
              session
            )
        ),
      [sessions]
    )

  const expiredSessions =
    useMemo(
      () =>
        sessions.filter(
          (session) =>
            isSessionExpired(
              session
            )
        ),
      [sessions]
    )

  const completedSessions =
    useMemo(
      () =>
        sessions.filter(
          (session) =>
            session.status ===
            'Submitted'
        ),
      [sessions]
    )

  // =========================================================
  // LOGIN SCREEN
  // =========================================================

  if (
    !token ||
    !user
  ) {
    return (
      <div className="admin-login-page">
        <div className="login-background-decoration login-decoration-one"></div>

        <div className="login-background-decoration login-decoration-two"></div>

        <form
          className="admin-login-card"
          onSubmit={login}
        >
          <div className="login-logo">
            <div className="login-logo-circle">
              <span>
                EG
              </span>
            </div>

            <h1>
              ExamGuru
            </h1>

            <p>
              Administration Portal
            </p>
          </div>

          {error && (
            <div className="login-error">
              {error}
            </div>
          )}

          <div className="login-input-group">
            <div className="login-input-icon">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  d="M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5Zm0 2c-4.418 0-8 2.686-8 6v2h16v-2c0-3.314-3.582-6-8-6Z"
                  fill="currentColor"
                />
              </svg>
            </div>

            <input
              type="text"
              value={
                username
              }
              onChange={
                (event) =>
                  setUsername(
                    event.target
                      .value
                  )
              }
              placeholder="Username"
              autoComplete="username"
              required
            />
          </div>

          <div className="login-input-group">
            <div className="login-input-icon">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  d="M17 8h-1V6a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2Zm-7-2a2 2 0 0 1 4 0v2h-4V6Zm3 10.73V19h-2v-2.27a2 2 0 1 1 2 0Z"
                  fill="currentColor"
                />
              </svg>
            </div>

            <input
              type="password"
              value={
                password
              }
              onChange={
                (event) =>
                  setPassword(
                    event.target
                      .value
                  )
              }
              placeholder="Password"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            className="admin-login-button"
            type="submit"
            disabled={
              loading
            }
          >
            {loading
              ? 'SIGNING IN...'
              : 'SIGN IN'}
          </button>

          <div className="login-security">
            <span className="security-dot"></span>

            Secure Examination Administration
          </div>
        </form>

        <div className="login-footer-text">
          ExamGuru Examination Management System
        </div>
      </div>
    )
  }

  // =========================================================
  // SIDEBAR ITEM
  // =========================================================

  function SidebarButton({
    id,
    label,
    icon,
  }) {
    return (
      <button
        type="button"
        className={
          activeSection === id
            ? 'sidebar-link active'
            : 'sidebar-link'
        }
        onClick={() =>
          goToSection(
            id
          )
        }
      >
        <span className="sidebar-icon">
          {icon}
        </span>

        <span>
          {label}
        </span>
      </button>
    )
  }

  // =========================================================
  // SESSION TABLE
  // =========================================================

  function SessionTable({
    data = sessions,
    liveMonitoring = false,
  }) {
    if (
      loading
    ) {
      return (
        <div className="empty-state">
          Loading examination sessions...
        </div>
      )
    }

    if (
      data.length === 0
    ) {
      return (
        <div className="empty-state">
          <div className="empty-state-icon">
            ◌
          </div>

          <h3>
            No examination sessions
          </h3>

          <p>
            Sessions will appear here when candidates begin examinations.
          </p>
        </div>
      )
    }

    return (
      <div className="session-table-wrap">
        <table className="session-table">
          <thead>
            <tr>
              <th>
                Candidate
              </th>

              <th>
                Examination
              </th>

              {liveMonitoring && (
                <>
                  <th>
                    Workstation
                  </th>

                  <th>
                    IP Address
                  </th>

                  <th>
                    Connection
                  </th>
                </>
              )}

              <th>
                Status
              </th>

              <th>
                Remaining
              </th>

              <th>
                Started
              </th>

              {liveMonitoring && (
                <th>
                  Reset History
                </th>
              )}

              <th>
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {data.map(
              (session) => {
                const expired =
                  isSessionExpired(
                    session
                  )

                const remaining =
                  getRemainingSeconds(
                    session
                  )

                const activity =
                  getLastActivityState(
                    session
                  )

                return (
                  <tr
                    key={
                      session.id
                    }
                  >
                    <td>
                      <div className="candidate-cell">
                        <div className="candidate-avatar">
                          {getInitials(
                            session
                              .candidateName
                          )}
                        </div>

                        <div>
                          <strong>
                            {
                              session
                                .candidateName
                            }
                          </strong>

                          <span className="table-subtext">
                            {session
                              .examinationNumber ||
                              'Candidate'}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <strong className="exam-name">
                        {
                          session
                            .examinationName
                        }
                      </strong>
                    </td>

                    {liveMonitoring && (
                      <>
                        <td>
                          <div className="workstation-cell">
                            <strong>
                              {session
                                .workstationIdentifier ||
                                'Not identified'}
                            </strong>

                            <span className="table-subtext">
                              Browser workstation
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className="ip-address">
                            {session
                              .clientIpAddress ||
                              '—'}
                          </span>
                        </td>

                        <td>
                          <div className="connection-cell">
                            <span
                              className={`connection-status ${activity.className}`}
                            >
                              <span className="connection-dot"></span>

                              {
                                activity.label
                              }
                            </span>

                            <span className="table-subtext">
                              {formatActivityAge(
                                session
                                  .lastActivityAtUtc
                              )}
                            </span>
                          </div>
                        </td>
                      </>
                    )}

                    <td>
                      <span
                        className={`session-status ${
                          expired
                            ? 'expired'
                            : session
                                .status
                                ?.toLowerCase()
                        }`}
                      >
                        {expired
                          ? 'Expired'
                          : session
                              .status}
                      </span>
                    </td>

                    <td>
                      {session.status ===
                        'InProgress' &&
                      !expired
                        ? formatRemaining(
                            remaining
                          )
                        : '—'}
                    </td>

                    <td>
                      {formatDate(
                        session
                          .startedAtUtc
                      )}
                    </td>

                    {liveMonitoring && (
                      <td>
                        {Number(
                          session
                            .resetCount
                        ) > 0 ? (
                          <div className="reset-history">
                            <strong>
                              {
                                session
                                  .resetCount
                              }{' '}
                              reset(s)
                            </strong>

                            <span className="table-subtext">
                              {formatDate(
                                session
                                  .lastResetAtUtc
                              )}
                            </span>

                            {session
                              .lastResetBy && (
                              <span className="table-subtext">
                                By{' '}
                                {
                                  session
                                    .lastResetBy
                                }
                              </span>
                            )}

                            {session
                              .lastResetReason && (
                              <span className="table-subtext">
                                {
                                  session
                                    .lastResetReason
                                }
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="no-action">
                            Never reset
                          </span>
                        )}
                      </td>
                    )}

                    <td>
                      {session.status ===
                      'InProgress' ? (
                        <div className="session-actions">
                          <button
                            className="small-action-button"
                            type="button"
                            onClick={() =>
                              openExtraTime(
                                session
                              )
                            }
                          >
                            + Time
                          </button>

                          {liveMonitoring && (
                            <button
                              className="small-action-button danger"
                              type="button"
                              onClick={() =>
                                openResetSession(
                                  session
                                )
                              }
                            >
                              Reset
                            </button>
                          )}

                          {liveMonitoring &&
                            canResetAll() && (
                              <button
                                className="small-action-button warning"
                                type="button"
                                onClick={() =>
                                  openResetExamination(
                                    session
                                  )
                                }
                              >
                                Reset All
                              </button>
                            )}
                        </div>
                      ) : (
                        <span className="no-action">
                          Completed
                        </span>
                      )}
                    </td>
                  </tr>
                )
              }
            )}
          </tbody>
        </table>
      </div>
    )
  }

  // =========================================================
  // DASHBOARD
  // =========================================================

  function DashboardView() {
    return (
      <div className="dashboard-home">
        <section className="dashboard-welcome">
          <div>
            <span className="eyebrow">
              Administration Overview
            </span>

            <h1>
              Examination Operations
            </h1>

            <p>
              Monitor examination activity, review sessions and manage approved recovery actions.
            </p>
          </div>

          <button
            type="button"
            className="refresh-button"
            onClick={() => loadSessions()}
            disabled={loading}
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5" />
            </svg>
          </button>
        </section>

        <section className="admin-stats-grid">
          <article className="admin-stat-card stat-total">
            <div className="stat-card-top">
              <div className="stat-icon blue">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4-8 4-8-4 8-4Zm-8 8 8 4 8-4M4 15l8 4 8-4" /></svg>
              </div>
              <span className="stat-chip positive">Live data</span>
            </div>
            <strong>{sessions.length}</strong>
            <span className="stat-label">Total Sessions</span>
          </article>

          <article className="admin-stat-card stat-progress">
            <div className="stat-card-top">
              <div className="stat-icon amber">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>
              </div>
              <span className="stat-chip warning">{inProgressSessions.length} active</span>
            </div>
            <strong>{inProgressSessions.length}</strong>
            <span className="stat-label">In Progress</span>
          </article>

          <article className="admin-stat-card stat-recovery">
            <div className="stat-card-top">
              <div className="stat-icon navy">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3.5 19h17L12 4Zm0 5v4M12 16h.01" /></svg>
              </div>
              <span className={`stat-chip ${expiredSessions.length > 0 ? 'danger' : 'neutral'}`}>{expiredSessions.length} critical</span>
            </div>
            <strong>{expiredSessions.length}</strong>
            <span className="stat-label">Recovery Required</span>
          </article>

          <article className="admin-stat-card stat-submitted">
            <div className="stat-card-top">
              <div className="stat-icon amber">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 12 3 3 7-7" /><circle cx="12" cy="12" r="9" /></svg>
              </div>
              <span className="stat-chip positive">{completedSessions.length} total</span>
            </div>
            <strong>{completedSessions.length}</strong>
            <span className="stat-label">Submitted</span>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Recent Activity
              </span>

              <h2>
                Examination sessions
              </h2>
            </div>

            <button
              className="text-button"
              type="button"
              onClick={() =>
                goToSection(
                  'sessions'
                )
              }
            >
              View all sessions →
            </button>
          </div>

          <SessionTable
            data={
              sessions.slice(
                0,
                8
              )
            }
          />
        </section>
      </div>
    )
  }

  // =========================================================
  // LIVE SESSION VIEW
  // =========================================================

  function SessionsView() {
    const activeExaminations =
      new Set(
        inProgressSessions.map(
          (session) =>
            session
              .examinationId
        )
      ).size

    const onlineCandidates =
      inProgressSessions.filter(
        (session) =>
          getLastActivityState(
            session
          ).className ===
          'online'
      ).length

    return (
      <>
        <section className="page-heading">
          <div>
            <span className="eyebrow">
              Live Monitoring
            </span>

            <h1>
              Live Examination Sessions
            </h1>

            <p>
              Monitor candidate workstations, network activity, examination timers and approved recovery actions in real time.
            </p>
          </div>

          <button
            className="refresh-button"
            type="button"
            onClick={() =>
              loadSessions()
            }
            disabled={
              loading
            }
          >
            ↻{' '}
            {loading
              ? 'Refreshing...'
              : 'Refresh'}
          </button>
        </section>

        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon green">
              ●
            </div>

            <div>
              <span>
                Candidates Online
              </span>

              <strong>
                {
                  onlineCandidates
                }
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ◉
            </div>

            <div>
              <span>
                Active Sessions
              </span>

              <strong>
                {
                  inProgressSessions
                    .length
                }
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon purple">
              ▤
            </div>

            <div>
              <span>
                Active Examinations
              </span>

              <strong>
                {
                  activeExaminations
                }
              </strong>
            </div>
          </article>

          <article className="admin-stat-card recovery">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Recovery Required
              </span>

              <strong>
                {
                  expiredSessions
                    .length
                }
              </strong>
            </div>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Candidate Monitoring
              </span>

              <h2>
                Examination workstations
              </h2>

              <p className="section-description">
                Live session information refreshes automatically every 10 seconds.
              </p>
            </div>
          </div>

          <SessionTable
            liveMonitoring
          />
        </section>
      </>
    )
  }

  // =========================================================
  // CURRENT PAGE
  // =========================================================

  function renderCurrentPage() {
    switch (
      activeSection
    ) {
      case 'dashboard':
        return (
          <DashboardView />
        )

      case 'sessions':
        return (
          <SessionsView />
        )

      case 'examination-periods':
        return (
          <ExaminationPeriods
            token={token}
            user={user}
          />
        )

      case 'examinations':
        return (
          <Examinations
            token={token}
            user={user}
          />
        )

      case 'caosce-live':
        return <CaosceDashboard token={token} user={user} />
      case 'caosce':
  return (
    <CaosceExaminations
      token={token}
      user={user}
    />
  )
      case 'caosce-questions':
        return (
          <CaosceQuestions
            token={token}
            user={user}
          />
        )

      case 'caosce-research':
        return (
          <CaosceResearchProjects
            token={token}
            user={user}
          />
        )

      case 'candidates':
        return (
          <Candidates
            token={token}
            user={user}
          />
        )

      case 'questions':
        return (
          <Questions
            token={token}
            user={user}
          />
        )

      case 'caosce-results':
        return <CaosceResults token={token} user={user} />

      case 'results':
        return (
          <Results
            token={token}
            user={user}
          />
        )

      case 'administration':
        return (
          <Administration
            token={token}
            user={user}
          />
        )

      default:
        return (
          <DashboardView />
        )
    }
  }

  // =========================================================
  // ADMIN PORTAL
  // =========================================================

  return (
    <div className="admin-portal">
      <aside
        className={
          mobileMenuOpen
            ? 'admin-sidebar open'
            : 'admin-sidebar'
        }
      >
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            EG
          </div>

          <div>
            <strong>
              ExamGuru
            </strong>

            <span>
              Admin Portal
            </span>
          </div>
        </div>

        <div className="sidebar-section-label">
          Overview
        </div>

        <nav className="sidebar-navigation">
          <SidebarButton
            id="dashboard"
            label="Dashboard"
            icon="▦"
          />

          <SidebarButton
            id="sessions"
            label="Live Sessions"
            icon="◉"
          />
        </nav>

        <div className="sidebar-section-label">
          Management
        </div>

        <nav className="sidebar-navigation">
          <SidebarButton
            id="examination-periods"
            label="Examination Periods"
            icon="◫"
          />

          <SidebarButton
            id="examinations"
            label="Examinations"
            icon="▤"
          />
{user?.roles?.some(role => ['SuperAdministrator', 'CentreAdministrator'].includes(role)) && <SidebarButton id="caosce-live" label="CAOSCE Live Dashboard" icon="◉" />}
<SidebarButton id="caosce"
            label="CAOSCE Examinations"
            icon="◎"
          />

          <SidebarButton
            id="caosce-questions"
            label="CAOSCE Question Bank"
            icon="◇"
          />

          <SidebarButton
            id="caosce-research"
            label="CAOSCE Research Project"
            icon="▣"
          />

          <SidebarButton
            id="candidates"
            label="Candidates"
            icon="♙"
          />

          <SidebarButton
            id="questions"
            label="Question Bank"
            icon="?"
          />

          <SidebarButton
            id="caosce-results"
            label="CAOSCE Results"
            icon="✓"
          />

          <SidebarButton
            id="results"
            label="Results"
            icon="✓"
          />
        </nav>

        <div className="sidebar-section-label">
          System
        </div>

        <nav className="sidebar-navigation">
          <SidebarButton
            id="administration"
            label="Administration"
            icon="⚙"
          />
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-avatar">
            {getInitials(
              user.fullName
            )}
          </div>

          <div className="sidebar-user-details">
            <strong>
              {
                user.fullName
              }
            </strong>

            <span>
              {
                user.username
              }
            </span>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="sidebar-overlay"
          onClick={() =>
            setMobileMenuOpen(
              false
            )
          }
        />
      )}

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-button"
              onClick={() =>
                setMobileMenuOpen(
                  (current) =>
                    !current
                )
              }
            >
              ☰
            </button>

            <div>
              <span className="topbar-context">
                ExamGuru
              </span>

              <strong>
                Administration Portal
              </strong>
            </div>
          </div>

          <div className="admin-user">
            <div className="topbar-user-info">
              <strong>
                {
                  user.fullName
                }
              </strong>

              <span>
                {user.roles?.join(
                  ', '
                )}
              </span>
            </div>

            <div className="topbar-avatar">
              {getInitials(
                user.fullName
              )}
            </div>

            <button
              type="button"
              className="logout-button"
              onClick={
                logout
              }
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="admin-dashboard">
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

          {renderCurrentPage()}
        </main>
      </div>

      {/* =====================================================
          EXTRA TIME MODAL
          ===================================================== */}

      {selectedSession && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Recovery Action
                </span>

                <h2>
                  Grant Extra Time
                </h2>
              </div>

              <button
                className="modal-close"
                onClick={
                  closeExtraTime
                }
                type="button"
              >
                ×
              </button>
            </div>

            <div className="recovery-summary">
              <div>
                <span>
                  Candidate
                </span>

                <strong>
                  {
                    selectedSession
                      .candidateName
                  }
                </strong>
              </div>

              <div>
                <span>
                  Examination
                </span>

                <strong>
                  {
                    selectedSession
                      .examinationName
                  }
                </strong>
              </div>

              <div>
                <span>
                  Current Expiry
                </span>

                <strong>
                  {formatDate(
                    selectedSession
                      .expiresAtUtc
                  )}
                </strong>
              </div>
            </div>

            <form
              onSubmit={
                grantExtraTime
              }
            >
              <label>
                Extra Minutes
              </label>

              <input
                type="number"
                min="1"
                max="240"
                value={
                  extraMinutes
                }
                onChange={
                  (event) =>
                    setExtraMinutes(
                      event.target
                        .value
                    )
                }
                placeholder="e.g. 15"
                required
              />

              <label>
                Reason
              </label>

              <textarea
                value={
                  extraTimeReason
                }
                onChange={
                  (event) =>
                    setExtraTimeReason(
                      event.target
                        .value
                    )
                }
                placeholder="e.g. Power failure at examination centre"
                rows="4"
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeExtraTime
                  }
                  disabled={
                    grantingTime
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={
                    grantingTime
                  }
                >
                  {grantingTime
                    ? 'Granting...'
                    : 'Grant Extra Time'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          RESET MODAL
          ===================================================== */}

      {(resetSession ||
        resetExamination) && (
        <div className="modal-backdrop">
          <div className="modal-card reset-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Examination Recovery
                </span>

                <h2>
                  {resetSession
                    ? 'Reset Candidate Examination'
                    : 'Reset Entire Examination'}
                </h2>
              </div>

              <button
                className="modal-close"
                onClick={
                  closeReset
                }
                type="button"
                disabled={
                  resetting
                }
              >
                ×
              </button>
            </div>

            <div className="reset-warning">
              <strong>
                ⚠ Destructive recovery action
              </strong>

              <p>
                {resetSession
                  ? 'The candidate’s saved answers will be deleted, the question order will be regenerated, and the examination timer will restart with the full duration.'
                  : 'All active candidates taking this examination will have their saved answers cleared and their examination timers restarted.'}
              </p>
            </div>

            <div className="recovery-summary">
              {resetSession && (
                <div>
                  <span>
                    Candidate
                  </span>

                  <strong>
                    {
                      resetSession
                        .candidateName
                    }
                  </strong>
                </div>
              )}

              <div>
                <span>
                  Examination
                </span>

                <strong>
                  {resetSession
                    ?.examinationName ||
                    resetExamination
                      ?.examinationName}
                </strong>
              </div>

              {resetSession && (
                <>
                  <div>
                    <span>
                      Workstation
                    </span>

                    <strong>
                      {resetSession
                        .workstationIdentifier ||
                        'Not identified'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Previous Resets
                    </span>

                    <strong>
                      {resetSession
                        .resetCount ||
                        0}
                    </strong>
                  </div>

                  {resetSession
                    .lastResetReason && (
                    <div>
                      <span>
                        Last Reset Reason
                      </span>

                      <strong>
                        {
                          resetSession
                            .lastResetReason
                        }
                      </strong>
                    </div>
                  )}
                </>
              )}
            </div>

            <form
              onSubmit={
                resetSession
                  ? resetOneSession
                  : resetAllSessions
              }
            >
              <label>
                Reason for Reset
              </label>

              <textarea
                value={
                  resetReason
                }
                onChange={
                  (event) =>
                    setResetReason(
                      event.target
                        .value
                    )
                }
                placeholder={
                  resetSession
                    ? 'e.g. Candidate workstation crashed during examination'
                    : 'e.g. Examination centre power failure'
                }
                rows="4"
                required
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeReset
                  }
                  disabled={
                    resetting
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="danger-button"
                  disabled={
                    resetting ||
                    !resetReason
                      .trim()
                  }
                >
                  {resetting
                    ? 'Resetting...'
                    : resetSession
                      ? 'Reset Candidate'
                      : 'Reset All Candidates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App