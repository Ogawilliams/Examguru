import { useExamPause, PauseNotice } from './useExamPause'
import { createStationDeadline, stationSecondsLeft } from './stationClock'
import { useEffect, useMemo, useRef, useState } from 'react'

function CaosceCandidatePortal({
    token,
    candidate,
    onLogout,
    onMessage,
    onError,
}) {
    const autoAttempted = useRef(new Set())
    const submitInFlight = useRef(false)
    const [submissionFailed, setSubmissionFailed] = useState(false)
    const [allocations, setAllocations] = useState([])
    const [loading, setLoading] = useState(false)
    const [startingSessionId, setStartingSessionId] = useState(null)
    const [activeSession, setActiveSession] = useState(null)
    const [questions, setQuestions] = useState([])
    const [answers, setAnswers] = useState({})
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
    const [remainingSeconds, setRemainingSeconds] = useState(0)
    const [savingQuestionId, setSavingQuestionId] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [autoSubmitting, setAutoSubmitting] = useState(false)

    const pauseState = useExamPause(token, 'caosce', activeSession?.id)

    useEffect(() => {
        loadAllocations()
    }, [token])

    useEffect(() => { if (pauseState.ready) setRemainingSeconds(pauseState.seconds) }, [pauseState.ready, pauseState.seconds])

    useEffect(() => {
        if (
            pauseState.paused ||
            !activeSession?.id ||
            remainingSeconds !== 0 ||
            !Number.isFinite(activeSession?.deadline) ||
            stationSecondsLeft(activeSession.deadline, performance.now()) > 0 ||
            submitting ||
            autoSubmitting ||
            questions.length === 0 ||
            autoAttempted.current.has(activeSession.id)
        ) {
            return
        }

        autoAttempted.current.add(activeSession.id)
        submitStation(true)
    }, [
        pauseState.paused,
        activeSession?.id,
        activeSession?.deadline,
        remainingSeconds,
        submitting,
        autoSubmitting,
        questions.length,
    ])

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

    async function apiFetch(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.body
                    ? { 'Content-Type': 'application/json' }
                    : {}),
                ...(options.headers || {}),
            },
        })

        if (response.status === 401) {
            onLogout()
            throw new Error('Your session has expired. Please sign in again.')
        }

        const data = await readResponse(response)

        if (!response.ok) {
            throw new Error(
                getErrorMessage(data, 'The CAOSCE request could not be completed.')
            )
        }

        return data
    }

    async function loadAllocations() {
        if (!token) {
            return
        }

        setLoading(true)
        onError('')

        try {
            const data = await apiFetch('/api/caosce-candidate-sessions/my')
            setAllocations(Array.isArray(data) ? data : [])
        } catch (err) {
            onError(err.message)
        } finally {
            setLoading(false)
        }
    }

    async function startQuestionStation(sessionId) {
        autoAttempted.current.delete(sessionId)
        setSubmissionFailed(false)
        setStartingSessionId(sessionId)
        onError('')
        onMessage('')

        try {
            const startData = await apiFetch(
                `/api/caosce-candidate-sessions/${sessionId}/start`,
                { method: 'POST' }
            )

            const questionRequestStarted = performance.now()
            const questionData = await apiFetch(
                `/api/caosce-candidate-sessions/${sessionId}/questions`
            )

            const loadedQuestions = Array.isArray(questionData?.questions)
                ? questionData.questions
                : []

            const restoredAnswers = {}

            loadedQuestions.forEach((question) => {
                if (question.selectedOptionId) {
                    restoredAnswers[question.caosceQuestionId] =
                        question.selectedOptionId
                }
            })

            const expiresAtUtc =
                startData?.expiresAtUtc || questionData?.expiresAtUtc || null

            const serverSeconds = questionData?.remainingSeconds
            const deadline = createStationDeadline(serverSeconds, questionRequestStarted)
            if (deadline === null) throw new Error('The server did not return a valid station timer. Please refresh and resume the station.')

            setActiveSession({
                deadline,
                ...startData,
                id: startData?.id || sessionId,
                expiresAtUtc,
                stationNumber:
                    startData?.stationNumber ?? questionData?.stationNumber,
                stationName:
                    startData?.stationName ?? questionData?.stationName,
            })
            setQuestions(loadedQuestions)
            setAnswers(restoredAnswers)
            setCurrentQuestionIndex(0)
            setRemainingSeconds(stationSecondsLeft(deadline, performance.now()))

            onMessage(
                startData?.resumed
                    ? 'CAOSCE Question station resumed.'
                    : 'CAOSCE Question station started.'
            )
        } catch (err) {
            onError(err.message)
        } finally {
            setStartingSessionId(null)
        }
    }

    async function saveAnswer(caosceQuestionId, selectedOptionId) {
        if (pauseState.paused) return
        if (
            pauseState.paused ||
            !activeSession?.id ||
            remainingSeconds <= 0 ||
            savingQuestionId ||
            submitting ||
            autoSubmitting
        ) {
            return
        }

        const previousValue = answers[caosceQuestionId]

        setAnswers((current) => ({
            ...current,
            [caosceQuestionId]: selectedOptionId,
        }))
        setSavingQuestionId(caosceQuestionId)
        onError('')

        try {
            await apiFetch(
                `/api/caosce-candidate-sessions/${activeSession.id}/answers`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        caosceQuestionId,
                        selectedOptionId,
                    }),
                }
            )
        } catch (err) {
            setAnswers((current) => {
                const next = { ...current }

                if (previousValue) {
                    next[caosceQuestionId] = previousValue
                } else {
                    delete next[caosceQuestionId]
                }

                return next
            })

            onError(err.message)
        } finally {
            setSavingQuestionId(null)
        }
    }

    async function submitStation(isAutomatic = false) {
        if (pauseState.paused) return
        if (!activeSession?.id || submitting || autoSubmitting || submitInFlight.current) {
            return
        }

        if (!isAutomatic) {
            const unanswered = Math.max(
                0,
                questions.length - Object.keys(answers).length
            )

            const warning =
                unanswered > 0
                    ? `You still have ${unanswered} unanswered CAOSCE question(s). Once submitted, this station cannot be reopened. Submit anyway?`
                    : 'Submit this CAOSCE Question station now? Once submitted, your answers cannot be changed.'

            if (!window.confirm(warning)) {
                return
            }
        }

        submitInFlight.current = true
        setSubmissionFailed(false)
        if (isAutomatic) {
            setAutoSubmitting(true)
        } else {
            setSubmitting(true)
        }

        onError('')

        try {
            await apiFetch(
                `/api/caosce-candidate-sessions/${activeSession.id}/submit`,
                { method: 'POST' }
            )

            closeStation()
            await loadAllocations()

            onMessage(
                isAutomatic
                    ? 'Time expired. Your CAOSCE Question station was submitted automatically.'
                    : 'CAOSCE Question station submitted successfully.'
            )
        } catch (err) {
            setSubmissionFailed(true)
            onError(err.message)
        } finally {
            submitInFlight.current = false
            setSubmitting(false)
            setAutoSubmitting(false)
        }
    }

    function closeStation() {
        setActiveSession(null)
        setQuestions([])
        setAnswers({})
        setCurrentQuestionIndex(0)
        setRemainingSeconds(0)
        setSavingQuestionId(null)
    }

    function formatTime(totalSeconds) {
        const safe = Math.max(0, Number(totalSeconds) || 0)
        const minutes = Math.floor(safe / 60)
        const seconds = safe % 60

        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
            2,
            '0'
        )}`
    }

    function formatDate(value) {
        if (!value) {
            return '—'
        }

        const date = new Date(value)
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
    }

    const totals = useMemo(() => {
        const stations = allocations.flatMap((allocation) =>
            Array.isArray(allocation.stations) ? allocation.stations : []
        )

        return {
            stations: stations.length,
            completed: stations.filter((station) => station.status === 'Completed')
                .length,
            pending: stations.filter((station) => station.status === 'Pending')
                .length,
            inProgress: stations.filter(
                (station) => station.status === 'InProgress'
            ).length,
        }
    }, [allocations])

    if (activeSession && questions.length > 0) {
        const question = questions[currentQuestionIndex]
        const answeredCount = Object.keys(answers).length

        return (
            <div className="caosce-station-overlay">
                <PauseNotice state={pauseState} />
                <header className="topbar caosce-overlay-topbar">
                    <div className="topbar-brand">
                        <div className="brand-mark small">EG</div>
                        <div>
                            <strong>ExamGuru CAOSCE</strong>
                            <span>Question Station in Progress</span>
                        </div>
                    </div>

                    <div
                        className={`exam-timer ${
                            remainingSeconds <= 60 ? 'exam-timer-danger' : ''
                        }`}
                    >
                        <span>
                            {remainingSeconds === 0
                                ? 'Time Expired'
                                : 'Station Time Remaining'}
                        </span>
                        <strong>{formatTime(remainingSeconds)}</strong>
                    </div>
                </header>

                <main className="dashboard">
                    <section className="welcome-panel caosce-station-banner">
                        <div>
                            <span className="eyebrow">CAOSCE Question Station</span>
                            <h1>
                                Station {activeSession.stationNumber}: {' '}
                                {activeSession.stationName}
                            </h1>
                            <p>
                                {activeSession.examinationName || 'CAOSCE Examination'} · {' '}
                                {candidate?.examinationNumber}
                            </p>
                        </div>

                        <div className="candidate-badge">
                            <span>Answered</span>
                            <strong>
                                {answeredCount} / {questions.length}
                            </strong>
                        </div>
                    </section>

                    {submissionFailed && <div className="alert error" role="alert">Submission was not confirmed. Your saved answers are retained. <button type="button" disabled={submitting || autoSubmitting} onClick={() => submitStation(true)}>Retry submission</button></div>}
                    {autoSubmitting && (
                        <div className="alert warning">
                            Time has expired. Your station is being submitted
                            automatically.
                        </div>
                    )}

                    <section className="section-card">
                        <div className="section-heading">
                            <div>
                                <span className="eyebrow">
                                    Question {currentQuestionIndex + 1} of {' '}
                                    {questions.length}
                                </span>
                                <h2>{question.questionText}</h2>
                            </div>
                            <div className="caosce-mark-badge">
                                {question.maximumMark} mark
                                {question.maximumMark === 1 ? '' : 's'}
                            </div>
                        </div>

                        <div className="question-options">
                            {(question.options || []).map((option) => {
                                const selected =
                                    answers[question.caosceQuestionId] === option.id

                                return (
                                    <label
                                        key={option.id}
                                        className={`option-card ${
                                            selected ? 'selected' : ''
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name={`caosce-${question.caosceQuestionId}`}
                                            checked={selected}
                                            disabled={
                                                savingQuestionId ===
                                                    question.caosceQuestionId ||
                                                submitting ||
                                                autoSubmitting ||
                                                remainingSeconds <= 0
                                            }
                                            onChange={() =>
                                                saveAnswer(
                                                    question.caosceQuestionId,
                                                    option.id
                                                )
                                            }
                                        />
                                        <span>{option.optionText}</span>
                                    </label>
                                )
                            })}
                        </div>

                        <div className="exam-navigation-row">
                            <button
                                type="button"
                                className="secondary-button"
                                disabled={currentQuestionIndex === 0}
                                onClick={() =>
                                    setCurrentQuestionIndex((current) =>
                                        Math.max(0, current - 1)
                                    )
                                }
                            >
                                Previous
                            </button>

                            {currentQuestionIndex < questions.length - 1 ? (
                                <button
                                    type="button"
                                    className="primary-button compact-primary"
                                    onClick={() =>
                                        setCurrentQuestionIndex((current) =>
                                            Math.min(questions.length - 1, current + 1)
                                        )
                                    }
                                >
                                    Next Question
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="primary-button compact-primary"
                                    disabled={
                                        submitting ||
                                        autoSubmitting ||
                                        Boolean(savingQuestionId) ||
                                        remainingSeconds <= 0
                                    }
                                    onClick={() => submitStation(false)}
                                >
                                    {submitting ? 'Submitting...' : 'Submit Station'}
                                </button>
                            )}
                        </div>
                    </section>

                    <section className="section-card">
                        <div className="section-heading">
                            <div>
                                <span className="eyebrow">Question Navigator</span>
                                <h2>Station progress</h2>
                            </div>
                        </div>

                        <div className="question-navigator">
                            {questions.map((item, index) => (
                                <button
                                    type="button"
                                    key={item.caosceQuestionId}
                                    className={`question-number ${
                                        answers[item.caosceQuestionId]
                                            ? 'answered'
                                            : ''
                                    } ${
                                        currentQuestionIndex === index ? 'current' : ''
                                    }`}
                                    onClick={() => setCurrentQuestionIndex(index)}
                                    disabled={autoSubmitting}
                                >
                                    {index + 1}
                                </button>
                            ))}
                        </div>

                        <div className="exam-submit-area">
                            <p>
                                Answered <strong>{answeredCount}</strong> of {' '}
                                <strong>{questions.length}</strong>
                            </p>
                            <button
                                type="button"
                                className="primary-button compact-primary"
                                disabled={
                                    submitting ||
                                    autoSubmitting ||
                                    Boolean(savingQuestionId) ||
                                    remainingSeconds <= 0
                                }
                                onClick={() => submitStation(false)}
                            >
                                {submitting
                                    ? 'Submitting...'
                                    : 'Finish & Submit Station'}
                            </button>
                        </div>
                    </section>
                </main>
            </div>
        )
    }

    return (
        <section className="section-card caosce-dashboard-section">
            <div className="section-heading">
                <div>
                    <span className="eyebrow">CAOSCE</span>
                    <h2>My CAOSCE stations</h2>
                    <p>
                        Complete Question stations here. Procedure stations are
                        completed with your assigned examiner.
                    </p>
                </div>

                <button
                    type="button"
                    className="secondary-button"
                    onClick={loadAllocations}
                    disabled={loading}
                >
                    {loading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            <div className="caosce-mini-stats">
                <div>
                    <span>Stations</span>
                    <strong>{totals.stations}</strong>
                </div>
                <div>
                    <span>Pending</span>
                    <strong>{totals.pending}</strong>
                </div>
                <div>
                    <span>In Progress</span>
                    <strong>{totals.inProgress}</strong>
                </div>
                <div>
                    <span>Completed</span>
                    <strong>{totals.completed}</strong>
                </div>
            </div>

            {loading && allocations.length === 0 && (
                <div className="empty-state">Loading CAOSCE allocations...</div>
            )}

            {!loading && allocations.length === 0 && (
                <div className="empty-state">
                    <h3>No CAOSCE allocation yet</h3>
                    <p>
                        Your CAOSCE examination and station allocations will appear
                        here when they are assigned.
                    </p>
                </div>
            )}

            <div className="caosce-allocation-list">
                {allocations.map((allocation) => (
                    <article className="caosce-allocation-card" key={allocation.id}>
                        <div className="exam-card-top">
                            <span
                                className={`status status-${String(
                                    allocation.status || 'Pending'
                                )
                                    .toLowerCase()
                                    .replaceAll(' ', '-')}`}
                            >
                                {allocation.status}
                            </span>
                            <span className="exam-code">
                                {allocation.examinationCode}
                            </span>
                        </div>

                        <div className="caosce-allocation-header">
                            <div>
                                <h3>{allocation.examinationName}</h3>
                                <p>
                                    {formatDate(allocation.examinationDate)}
                                    {allocation.venue ? ` · ${allocation.venue}` : ''}
                                </p>
                            </div>
                            <div className="caosce-progress-pill">
                                {allocation.stations?.filter(
                                    (station) => station.status === 'Completed'
                                ).length || 0}
                                {' / '}
                                {allocation.stations?.length || 0} stations
                            </div>
                        </div>

                        {allocation.instructions && (
                            <div className="caosce-instructions">
                                {allocation.instructions}
                            </div>
                        )}

                        <div className="caosce-station-grid">
                            {(allocation.stations || []).map((station) => {
                                const isQuestion =
                                    String(station.stationType).toLowerCase() ===
                                    'question'
                                const isCompleted = station.status === 'Completed'
                                const canStart =
                                    isQuestion &&
                                    !isCompleted &&
                                    allocation.examinationStatus === 'Active'

                                return (
                                    <div className="caosce-station-card" key={station.sessionId}>
                                        <div className="caosce-station-card-top">
                                            <span className="station-number-chip">
                                                Station {station.stationNumber}
                                            </span>
                                            <span
                                                className={`status status-${String(
                                                    station.status || 'Pending'
                                                )
                                                    .toLowerCase()
                                                    .replaceAll(' ', '-')}`}
                                            >
                                                {station.status}
                                            </span>
                                        </div>

                                        <h4>{station.stationName}</h4>
                                        <p>
                                            {station.stationType} · {' '}
                                            {station.durationMinutes} min
                                        </p>

                                        {station.candidateInstructions && (
                                            <div className="station-instruction-text">
                                                {station.candidateInstructions}
                                            </div>
                                        )}

                                        {!isQuestion && !isCompleted && (
                                            <div className="examiner-handled-note">
                                                Procedure station — your examiner will
                                                start and score this station.
                                            </div>
                                        )}

                                        {isCompleted && (
                                            <div className="completed-note">
                                                Station completed.
                                            </div>
                                        )}

                                        {canStart && (
                                            <button
                                                type="button"
                                                className="primary-button"
                                                disabled={
                                                    startingSessionId === station.sessionId ||
                                                    false
                                                }
                                                onClick={() =>
                                                    startQuestionStation(station.sessionId)
                                                }
                                            >
                                                {false
                                                    ? 'Change Password Before Starting'
                                                    : startingSessionId === station.sessionId
                                                        ? 'Opening Station...'
                                                        : station.status === 'InProgress'
                                                            ? 'Resume Question Station'
                                                            : 'Start Question Station'}
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </article>
                ))}
            </div>
        </section>
    )
}

export default CaosceCandidatePortal
