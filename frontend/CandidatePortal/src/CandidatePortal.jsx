import { useExamPause, PauseNotice } from './useExamPause'
import { useEffect, useRef, useState } from 'react'
import CaosceCandidatePortal from './CaosceCandidatePortal'

// =========================================================
// WORKSTATION IDENTIFIER
// =========================================================

function getOrCreateWorkstationIdentifier() {
    const storageKey =
        'examGuruWorkstationIdentifier'

    let workstationId =
        localStorage.getItem(
            storageKey
        )

    if (workstationId) {
        return workstationId
    }

    const randomPart =
        typeof crypto !== 'undefined' &&
        crypto.randomUUID
            ? crypto
                .randomUUID()
                .replaceAll('-', '')
                .slice(0, 8)
                .toUpperCase()
            : Math.random()
                .toString(36)
                .slice(2, 10)
                .toUpperCase()

    workstationId =
        `EG-${randomPart}`

    localStorage.setItem(
        storageKey,
        workstationId
    )

    return workstationId
}

// =========================================================
// COMPONENT
// =========================================================

function CandidatePortal({
    token,
    candidate,
    onLogout,
    onCandidateUpdated,
}) {
    const autoAttempted = useRef(new Set())
    const [autoSubmissionFailed, setAutoSubmissionFailed] = useState(false)
    const [exams, setExams] =
        useState([])

    const [results, setResults] =
        useState([])

    const [loading, setLoading] =
        useState(false)

    const [resultsLoading, setResultsLoading] =
        useState(false)

    const [message, setMessage] =
        useState('')

    const [error, setError] =
        useState('')

    const [
        activeDashboardTab,
        setActiveDashboardTab,
    ] = useState('instructions')

    const [workstationIdentifier] =
        useState(() =>
            getOrCreateWorkstationIdentifier()
        )

    // =====================================================
    // PASSWORD CHANGE STATE
    // =====================================================

    const [
        showPasswordChange,
        setShowPasswordChange,
    ] = useState(false)

    const [
        currentPassword,
        setCurrentPassword,
    ] = useState('')

    const [
        newPassword,
        setNewPassword,
    ] = useState('')

    const [
        confirmPassword,
        setConfirmPassword,
    ] = useState('')

    const [
        changingPassword,
        setChangingPassword,
    ] = useState(false)

    // =====================================================
    // EXAM STATE
    // =====================================================

    const [
        currentSession,
        setCurrentSession,
    ] = useState(() => {
        const saved =
            localStorage.getItem(
                'currentExamSession'
            )

        return saved
            ? JSON.parse(saved)
            : null
    })

    const [questions, setQuestions] =
        useState([])

    const [
        currentQuestionIndex,
        setCurrentQuestionIndex,
    ] = useState(0)

    const [answers, setAnswers] =
        useState({})

    const [flaggedQuestions, setFlaggedQuestions] =
        useState([])

    const [
        savingAnswer,
        setSavingAnswer,
    ] = useState(false)

    const [
        remainingSeconds,
        setRemainingSeconds,
    ] = useState(0)

    const [examMode, setExamMode] =
        useState(false)

    const [submitting, setSubmitting] =
        useState(false)

    const [
        autoSubmitting,
        setAutoSubmitting,
    ] = useState(false)

    const [timerReady, setTimerReady] =
        useState(false)

    const pauseState = useExamPause(token, 'cbt', examMode ? currentSession?.id : null)

    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {
        if (token) {
            loadDashboard()
        }
    }, [token])

    async function loadDashboard() {
        await Promise.all([
            loadMyExams(),
            loadMyResults(),
        ])
    }

    // =====================================================
    // TIMER
    // =====================================================

    useEffect(() => {
        setTimerReady(pauseState.ready)
        if (pauseState.ready) setRemainingSeconds(pauseState.seconds)
    }, [pauseState.ready, pauseState.seconds])

    // =====================================================
    // HEARTBEAT
    // =====================================================

    useEffect(() => {
        if (
            !examMode ||
            !currentSession?.id
        ) {
            return
        }

        const sessionId =
            currentSession.id

        sendHeartbeat(
            sessionId
        )

        const heartbeatTimer =
            setInterval(
                () => {
                    sendHeartbeat(
                        sessionId
                    )
                },
                10000
            )

        return () => {
            clearInterval(
                heartbeatTimer
            )
        }
    }, [
        examMode,
        currentSession?.id,
        workstationIdentifier,
    ])

    // =====================================================
    // AUTO SUBMIT
    // =====================================================

    useEffect(() => {
        if (
            !timerReady ||
            !examMode ||
            pauseState.paused ||
            !currentSession?.id ||
            remainingSeconds !== 0 ||
            autoSubmitting ||
            submitting
        ) {
            return
        }

        autoSubmitExam()
    }, [
        timerReady,
        examMode,
        currentSession,
        pauseState.paused,
        remainingSeconds,
        autoSubmitting,
        submitting,
    ])

    // =====================================================
    // LOAD EXAMS
    // =====================================================

    async function loadMyExams() {
        if (!token) {
            return
        }

        setLoading(true)
        setError('')

        try {
            const response =
                await fetch(
                    '/api/examination-candidates/my',
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token}`,
                        },
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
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
                        'Unable to load your examinations.'
                    )
                )
            }

            setExams(
                Array.isArray(data)
                    ? data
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

    // =====================================================
    // LOAD RESULTS
    // =====================================================

    async function loadMyResults() {
        if (!token) {
            return
        }

        setResultsLoading(true)

        try {
            const response =
                await fetch(
                    '/api/results/my',
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token}`,
                        },
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
                )
            }

            if (response.status === 403) {
                throw new Error(
                    'Your account is not permitted to view candidate results.'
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
                        'Unable to load your published results.'
                    )
                )
            }

            setResults(
                Array.isArray(data)
                    ? data
                    : []
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setResultsLoading(false)
        }
    }

    // =====================================================
    // PASSWORD CHANGE
    //
    // Backend endpoint will be added next.
    // =====================================================

    async function changePassword(event) {
        event.preventDefault()

        setError('')
        setMessage('')

        if (!currentPassword) {
            setError(
                'Enter your current password.'
            )
            return
        }

        if (newPassword.length < 4) {
            setError(
                'Your new password must contain at least 4 characters.'
            )
            return
        }

        if (
            newPassword !==
            confirmPassword
        ) {
            setError(
                'The new password and confirmation password do not match.'
            )
            return
        }

        if (
            newPassword ===
            currentPassword
        ) {
            setError(
                'Your new password must be different from your current password.'
            )
            return
        }

        setChangingPassword(true)

        try {
            const response =
                await fetch(
                    '/api/auth/candidate-change-password',
                    {
                        method:
                            'POST',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,

                            'Content-Type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                currentPassword,
                                newPassword,
                                confirmPassword,
                            }),
                    }
                )

            if (response.status === 401) {
                onLogout()
                return
            }

            const data =
                await readResponse(
                    response
                )

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        'Unable to change your password.'
                    )
                )
            }

            const updatedCandidate = {
                ...candidate,
                mustChangePassword: false,
            }

            onCandidateUpdated(
                updatedCandidate
            )

            setCurrentPassword('')
            setNewPassword('')
            setConfirmPassword('')

            setShowPasswordChange(false)

            setMessage(
                'Your password was changed successfully.'
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setChangingPassword(false)
        }
    }

    // =====================================================
    // START / RESUME EXAM
    // =====================================================

    async function startExam(
        allocationId
    ) {
        setLoading(true)
        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    '/api/examination-sessions/start-my',
                    {
                        method:
                            'POST',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,

                            'Content-Type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                examinationCandidateId:
                                    allocationId,

                                workstationIdentifier,
                            }),
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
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
                        'Unable to start examination.'
                    )
                )
            }

            localStorage.setItem(
                'currentExamSession',
                JSON.stringify(
                    data
                )
            )

            setCurrentSession(
                data
            )

            setMessage(
                data.resumed
                    ? 'Your examination session has been resumed.'
                    : 'Your examination has started successfully.'
            )

            await loadQuestions(
                data
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoading(false)
        }
    }

    // =====================================================
    // LOAD QUESTIONS
    // =====================================================

    async function loadQuestions(
        session
    ) {
        if (!token) {
            onLogout()

            throw new Error(
                'Your session has expired. Please sign in again.'
            )
        }

        if (!session?.id) {
            throw new Error(
                'Examination session could not be determined.'
            )
        }

        const response =
            await fetch(
                `/api/examination-sessions/${session.id}/questions`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`,
                    },
                }
            )

        if (response.status === 401) {
            onLogout()

            throw new Error(
                'Your session has expired. Please sign in again.'
            )
        }

        if (response.status === 403) {
            throw new Error(
                'You are not permitted to access this examination session.'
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
                    'Unable to load examination questions.'
                )
            )
        }

        if (
            !Array.isArray(data) ||
            data.length === 0
        ) {
            throw new Error(
                'No questions were returned for this examination.'
            )
        }

        const restoredAnswers = {}

        data.forEach(
            (question) => {
                if (
                    question
                        .selectedOptionId
                ) {
                    restoredAnswers[
                        question.id
                    ] =
                        question
                            .selectedOptionId
                }
            }
        )

        setQuestions(data)

        setCurrentQuestionIndex(0)

        setAnswers(
            restoredAnswers
        )

        setTimerReady(false)

        setExamMode(true)

        if (
            session.expiresAtUtc
        ) {
            const seconds =
                Math.max(
                    0,
                    Math.floor(
                        (
                            new Date(
                                session
                                    .expiresAtUtc
                            ).getTime() -
                            Date.now()
                        ) / 1000
                    )
                )

            setRemainingSeconds(
                seconds
            )
        } else {
            setRemainingSeconds(0)
        }
    }

    // =====================================================
    // HEARTBEAT
    // =====================================================

    async function sendHeartbeat(
        sessionId
    ) {
        if (
            !sessionId ||
            !token
        ) {
            return
        }

        try {
            const response =
                await fetch(
                    `/api/examination-sessions/${sessionId}/heartbeat`,
                    {
                        method:
                            'PATCH',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,

                            'Content-Type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                workstationIdentifier,
                            }),
                    }
                )

            if (
                response.status === 401 ||
                response.status === 403
            ) {
                return
            }

            if (!response.ok) {
                console.warn(
                    'Examination heartbeat was not accepted.'
                )
            }
        } catch (err) {
            console.warn(
                'Examination heartbeat failed:',
                err
            )
        }
    }

    // =====================================================
    // SAVE ANSWER
    // =====================================================

    async function selectAnswer(
        questionId,
        optionId
    ) {
        if (
            pauseState.paused ||
            !currentSession?.id ||
            remainingSeconds <= 0 ||
            autoSubmitting ||
            submitting
        ) {
            return
        }

        const previousOption =
            answers[
                questionId
            ]

        setAnswers(
            (current) => ({
                ...current,

                [questionId]:
                    optionId,
            })
        )

        setSavingAnswer(true)
        setError('')

        try {
            const response =
                await fetch(
                    `/api/examination-sessions/${currentSession.id}/answers`,
                    {
                        method:
                            'POST',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,

                            'Content-Type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                questionId,

                                selectedOptionId:
                                    optionId,
                            }),
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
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
                        'Unable to save your answer.'
                    )
                )
            }

            sendHeartbeat(
                currentSession.id
            )
        } catch (err) {
            setAnswers(
                (current) => {
                    const updated = {
                        ...current,
                    }

                    if (
                        previousOption
                    ) {
                        updated[
                            questionId
                        ] =
                            previousOption
                    } else {
                        delete updated[
                            questionId
                        ]
                    }

                    return updated
                }
            )

            setError(
                err.message
            )
        } finally {
            setSavingAnswer(false)
        }
    }

    // =====================================================
    // CLEAR EXAM STATE
    // =====================================================

    function clearExamState() {
        setAutoSubmissionFailed(false)
        localStorage.removeItem(
            'currentExamSession'
        )

        setCurrentSession(null)
        setQuestions([])
        setAnswers({})
        setFlaggedQuestions([])
        setCurrentQuestionIndex(0)
        setRemainingSeconds(0)
        setTimerReady(false)
        setExamMode(false)
    }

    // =====================================================
    // AUTO SUBMIT
    // =====================================================

    async function autoSubmitExam() {
        if (
            pauseState.paused ||
            !currentSession?.id ||
            autoSubmitting ||
            submitting
        ) {
            return
        }

        if (autoAttempted.current.has(currentSession.id)) return
        autoAttempted.current.add(currentSession.id)
        setAutoSubmissionFailed(false)
        setAutoSubmitting(true)
        setError('')

        try {
            if (!token) {
                onLogout()
                return
            }

            const response =
                await fetch(
                    `/api/examination-sessions/${currentSession.id}/submit`,
                    {
                        method:
                            'POST',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,
                        },
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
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
                        'Your examination time expired, but automatic submission failed.'
                    )
                )
            }

            clearExamState()

            setMessage(
                'Time expired. Your examination was submitted automatically. Your result will appear after it is published.'
            )

            await Promise.all([
                loadMyExams(),
                loadMyResults(),
            ])

            window.alert(
                'Time is up. Your examination has been submitted automatically.'
            )
        } catch (err) {
            setAutoSubmissionFailed(true)
            setError(
                err.message
            )
        } finally {
            setAutoSubmitting(false)
        }
    }

    // =====================================================
    // MANUAL SUBMIT
    // =====================================================

    async function submitExam() {
        if (
            pauseState.paused ||
            !currentSession?.id ||
            submitting ||
            autoSubmitting ||
            remainingSeconds <= 0
        ) {
            return
        }

        const answeredCount =
            Object.keys(
                answers
            ).length

        const unansweredCount =
            Math.max(
                0,
                questions.length -
                    answeredCount
            )

        const warning =
            unansweredCount > 0
                ? `You still have ${unansweredCount} unanswered question(s).\n\nOnce submitted, you cannot change your answers.\n\nSubmit anyway?`
                : 'Are you sure you want to submit your examination?\n\nOnce submitted, you cannot change your answers.'

        const confirmed =
            window.confirm(
                warning
            )

        if (!confirmed) {
            return
        }

        setSubmitting(true)
        setError('')

        try {
            const response =
                await fetch(
                    `/api/examination-sessions/${currentSession.id}/submit`,
                    {
                        method:
                            'POST',

                        headers: {
                            Authorization:
                                `Bearer ${token}`,
                        },
                    }
                )

            if (response.status === 401) {
                onLogout()

                throw new Error(
                    'Your session has expired. Please sign in again.'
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
                        'Unable to submit examination.'
                    )
                )
            }

            clearExamState()

            setMessage(
                'Your examination was submitted successfully. Your result will appear after it is published.'
            )

            await Promise.all([
                loadMyExams(),
                loadMyResults(),
            ])

            window.alert(
                'Examination submitted successfully.'
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setSubmitting(false)
        }
    }

    // =====================================================
    // CBT KEYBOARD SHORTCUTS / FLAGGING
    // =====================================================

    function toggleFlag(questionId) {
        if (!questionId) return

        setFlaggedQuestions((current) =>
            current.includes(questionId)
                ? current.filter((id) => id !== questionId)
                : [...current, questionId]
        )
    }

    useEffect(() => {
        if (!examMode || questions.length === 0) return

        function handleExamKeyDown(event) {
            if (pauseState.paused) return
            if (event.ctrlKey || event.metaKey || event.altKey) return

            const target = event.target
            const tagName = target?.tagName?.toLowerCase()
            if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') return

            const key = event.key.toLowerCase()
            const question = questions[currentQuestionIndex]
            if (!question) return

            if (['a', 'b', 'c', 'd'].includes(key)) {
                const optionIndex = key.charCodeAt(0) - 97
                const option = question.options?.[optionIndex]
                if (option && !savingAnswer && !submitting && !autoSubmitting && remainingSeconds > 0) {
                    event.preventDefault()
                    selectAnswer(question.id, option.id)
                }
                return
            }

            if (key === 'n' && currentQuestionIndex < questions.length - 1) {
                event.preventDefault()
                setCurrentQuestionIndex((current) => Math.min(questions.length - 1, current + 1))
                return
            }

            if (key === 'p' && currentQuestionIndex > 0) {
                event.preventDefault()
                setCurrentQuestionIndex((current) => Math.max(0, current - 1))
                return
            }

            if (key === 'f') {
                event.preventDefault()
                toggleFlag(question.id)
                return
            }

            if (key === 's' && !submitting && !autoSubmitting && remainingSeconds > 0) {
                event.preventDefault()
                submitExam()
            }
        }

        window.addEventListener('keydown', handleExamKeyDown)
        return () => window.removeEventListener('keydown', handleExamKeyDown)
    }, [
        pauseState.paused,
        examMode,
        questions,
        currentQuestionIndex,
        answers,
        savingAnswer,
        submitting,
        autoSubmitting,
        remainingSeconds,
    ])

    // =====================================================
    // RESPONSE HELPERS
    // =====================================================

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

    // =====================================================
    // FORMAT HELPERS
    // =====================================================

    function formatTime(
        totalSeconds
    ) {
        const safeSeconds =
            Math.max(
                0,
                totalSeconds
            )

        const hours =
            Math.floor(
                safeSeconds / 3600
            )

        const minutes =
            Math.floor(
                (
                    safeSeconds %
                    3600
                ) / 60
            )

        const seconds =
            safeSeconds % 60

        if (hours > 0) {
            return `${String(hours).padStart(
                2,
                '0'
            )}:${String(minutes).padStart(
                2,
                '0'
            )}:${String(seconds).padStart(
                2,
                '0'
            )}`
        }

        return `${String(minutes).padStart(
            2,
            '0'
        )}:${String(seconds).padStart(
            2,
            '0'
        )}`
    }

    function formatDate(value) {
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

    const fullName = [
        candidate.firstName,
        candidate.middleName,
        candidate.lastName,
    ]
        .filter(Boolean)
        .join(' ')

    // =====================================================
    // EXAM SCREEN
    // =====================================================

    if (
        examMode &&
        currentSession &&
        questions.length > 0
    ) {
        const question = questions[currentQuestionIndex]
        const answeredCount = Object.keys(answers).length
        const progress = Math.round((answeredCount / questions.length) * 100)
        const candidatePhoto = candidate.photoUrl || candidate.passportUrl || candidate.imageUrl || ''
        const currentFlagged = flaggedQuestions.includes(question.id)

        return (
            <div className="cbt-exam-shell">
                <PauseNotice state={pauseState} />
                <div className="cbt-exam-overlay" />

                <header className="cbt-exam-header">
                    <div className="cbt-brand-block">
                        <div className="cbt-logo-mark">EG</div>
                        <div>
                            <strong>EXAMGURU CBT EXAMINATION SYSTEM</strong>
                            <span>Secure Candidate Examination Portal</span>
                        </div>
                    </div>

                    <div className="cbt-header-right">
                        <span>Candidate: <strong>{fullName.toUpperCase()}</strong></span>
                        <button type="button" className="cbt-header-link" onClick={onLogout}>Logout</button>
                        <div className={`cbt-time-box ${remainingSeconds <= 300 ? 'danger' : ''}`}>
                            <span>Time Remaining:</span>
                            <strong>{formatTime(remainingSeconds)}</strong>
                        </div>
                    </div>
                </header>

                <main className="cbt-exam-main">
                    <aside className="cbt-candidate-card">
                        {candidatePhoto ? (
                            <img src={candidatePhoto} alt={fullName} className="cbt-candidate-photo" />
                        ) : (
                            <div className="cbt-candidate-photo cbt-photo-fallback">
                                {(candidate.firstName?.[0] || '')}{(candidate.lastName?.[0] || '')}
                            </div>
                        )}
                        <h2>{fullName.toUpperCase()}</h2>
                        <p><strong>Reg:</strong> {candidate.examinationNumber}</p>
                        <p><strong>Exam:</strong> {currentSession.examinationName}</p>
                        <p><strong>Workstation:</strong> {workstationIdentifier}</p>
                    </aside>

                    <section className="cbt-question-card">
                        <div className="cbt-question-card-title">EXAM CONTENT</div>
                        <div className="cbt-question-meta">
                            <strong>Question {currentQuestionIndex + 1} of {questions.length}</strong>
                            <span>{currentSession.examinationName}</span>
                        </div>

                        {error && <div className="alert error">{error}</div>}
                        {autoSubmissionFailed && <div className="alert error" role="alert">Submission was not confirmed. Your saved answers are retained. <button type="button" disabled={submitting || autoSubmitting} onClick={() => { autoAttempted.current.delete(currentSession.id); autoSubmitExam() }}>Retry submission</button></div>}
                        {autoSubmitting && <div className="alert warning">Time has expired. Your examination is being submitted automatically.</div>}

                        <h1 className="cbt-question-text">{question.questionText}</h1>

                        <div className="cbt-options-list">
                            {question.options?.map((option, optionIndex) => {
                                const selected = answers[question.id] === option.id
                                const letter = String.fromCharCode(65 + optionIndex)
                                return (
                                    <label key={option.id} className={`cbt-option ${selected ? 'selected' : ''}`}>
                                        <input
                                            type="radio"
                                            name={`question-${question.id}`}
                                            checked={selected}
                                            disabled={savingAnswer || submitting || autoSubmitting || remainingSeconds <= 0}
                                            onChange={() => selectAnswer(question.id, option.id)}
                                        />
                                        <span className="cbt-radio" />
                                        <span className="cbt-option-letter">({letter})</span>
                                        <span>{option.optionText}</span>
                                    </label>
                                )
                            })}
                        </div>

                        <div className="cbt-answer-state">
                            {savingAnswer ? 'Saving answer…' : answers[question.id] ? 'Answer saved' : 'Select an answer'}
                            {currentFlagged && <span className="cbt-flag-note">Flagged for review</span>}
                        </div>
                    </section>

                    <aside className="cbt-shortcuts-card">
                        <h3>KEYBOARD SHORTCUTS</h3>
                        <div className="cbt-shortcut"><kbd>A-D</kbd><span>Select option</span></div>
                        <div className="cbt-shortcut"><kbd>N</kbd><span>Next</span></div>
                        <div className="cbt-shortcut"><kbd>P</kbd><span>Previous</span></div>
                        <div className="cbt-shortcut"><kbd>F</kbd><span>Flag / unflag</span></div>
                        <div className="cbt-shortcut"><kbd>S</kbd><span>Submit</span></div>
                        <div className="cbt-progress-divider" />
                        <h3>EXAM PROGRESS</h3>
                        <div className="cbt-progress-ring" style={{ '--progress': `${progress * 3.6}deg` }}>
                            <div><strong>{progress}%</strong></div>
                        </div>
                        <p className="cbt-progress-copy">{answeredCount} of {questions.length} answered</p>
                    </aside>
                </main>

                <div className="cbt-action-bar">
                    <button
                        type="button"
                        className="cbt-end-button"
                        onClick={submitExam}
                        disabled={submitting || savingAnswer || autoSubmitting || remainingSeconds <= 0}
                    >
                        {submitting ? 'Submitting…' : 'End Exam'}
                    </button>

                    <div className="cbt-action-right">
                        <button
                            type="button"
                            className={`cbt-flag-button ${currentFlagged ? 'active' : ''}`}
                            onClick={() => toggleFlag(question.id)}
                        >
                            {currentFlagged ? 'Unflag' : 'Flag for Review'}
                        </button>
                        <button
                            type="button"
                            className="cbt-nav-button secondary"
                            disabled={currentQuestionIndex === 0 || autoSubmitting}
                            onClick={() => setCurrentQuestionIndex((current) => Math.max(0, current - 1))}
                        >Previous</button>
                        <button
                            type="button"
                            className="cbt-nav-button primary"
                            disabled={currentQuestionIndex >= questions.length - 1 || autoSubmitting}
                            onClick={() => setCurrentQuestionIndex((current) => Math.min(questions.length - 1, current + 1))}
                        >Next</button>
                    </div>
                </div>

                <section className="cbt-navigator-panel">
                    <h3>QUESTION STATUS NAVIGATOR</h3>
                    <div className="cbt-navigator-body">
                        <div className="cbt-question-grid">
                            {questions.map((item, index) => {
                                const answered = Boolean(answers[item.id])
                                const flagged = flaggedQuestions.includes(item.id)
                                const current = index === currentQuestionIndex
                                const statusClass = flagged ? 'flagged' : answered ? 'answered' : current ? 'current' : 'unattempted'
                                return (
                                    <button
                                        type="button"
                                        key={item.id}
                                        className={`cbt-qnum ${statusClass} ${current ? 'is-current' : ''}`}
                                        onClick={() => setCurrentQuestionIndex(index)}
                                        disabled={autoSubmitting}
                                    >{index + 1}</button>
                                )
                            })}
                        </div>
                        <div className="cbt-legend">
                            <span><i className="answered" />Answered</span>
                            <span><i className="unanswered" />Current / Unanswered</span>
                            <span><i className="flagged" />Flagged for Review</span>
                            <span><i className="unattempted" />Un-attempted</span>
                        </div>
                    </div>
                </section>

                <footer className="cbt-exam-footer">
                    <span>ExamGuru CBT Examination System</span>
                    <span>Powered by ExamGuru</span>
                </footer>
            </div>
        )
    }

    // =====================================================
    // CANDIDATE HOME / INSTRUCTIONS
    // =====================================================

    const candidatePhoto = candidate.photoUrl || candidate.passportUrl || candidate.imageUrl || ''
    const availableExam = exams.find((exam) => exam.status === 'InProgress') || exams.find((exam) => exam.status === 'Pending')
    const nowLabel = new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

    function handleStartFromInstructions() {
        if (availableExam) {
            startExam(availableExam.allocationId)
            return
        }
        setActiveDashboardTab('exams')
    }

    return (
        <div className="candidate-reference-shell">
            <div className="candidate-reference-overlay" />

            <div className="candidate-reference-window">
                <header className="candidate-reference-header">
                    <div className="cbt-brand-block candidate-brand">
                        <div className="cbt-logo-mark">EG</div>
                        <div>
                            <strong>EXAMGURU EXAMINATION SYSTEM</strong>
                            <span>Candidate Portal</span>
                        </div>
                    </div>
                    <div className="candidate-header-actions">
                        <button type="button" onClick={() => setShowPasswordChange(true)}>Account</button>
                        <button type="button" onClick={onLogout}>Logout</button>
                        <div className="candidate-date-box">{nowLabel}</div>
                    </div>
                </header>

                <div className="candidate-reference-body">
                    <aside className="candidate-reference-nav">
                        <button
                            type="button"
                            className={activeDashboardTab === 'instructions' ? 'active' : ''}
                            onClick={() => setActiveDashboardTab('instructions')}
                        ><span>ⓘ</span> Instructions</button>
                        <button
                            type="button"
                            className={activeDashboardTab === 'exams' || activeDashboardTab === 'caosce' ? 'active' : ''}
                            onClick={() => setActiveDashboardTab('exams')}
                        ><span>▣</span> Test</button>
                        <button
                            type="button"
                            className={activeDashboardTab === 'results' ? 'active' : ''}
                            onClick={() => setActiveDashboardTab('results')}
                        ><span>▤</span> Results</button>
                    </aside>

                    <main className="candidate-reference-content">
                        {message && <div className="alert success">{message}</div>}
                        {error && <div className="alert error">{error}</div>}

                        {showPasswordChange && (
                            <section className="candidate-password-panel">
                                <div className="section-heading">
                                    <div><span className="eyebrow">Account Security</span><h2>Change Password</h2></div>
                                    <button type="button" className="secondary-button" onClick={() => setShowPasswordChange(false)}>Close</button>
                                </div>
                                <form onSubmit={changePassword} className="password-change-form">
                                    <label>Current Password</label>
                                    <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                                    <label>New Password</label>
                                    <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={4} required />
                                    <label>Confirm New Password</label>
                                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={4} required />
                                    <button type="submit" className="primary-button" disabled={changingPassword}>{changingPassword ? 'Changing…' : 'Change Password'}</button>
                                </form>
                            </section>
                        )}

                        {!showPasswordChange && activeDashboardTab === 'instructions' && (
                            <section className="candidate-instructions-stage">
                                <div className="candidate-clock-chip">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                <div className="candidate-profile-hero">
                                    {candidatePhoto ? (
                                        <img src={candidatePhoto} alt={fullName} />
                                    ) : (
                                        <div className="candidate-profile-fallback">{(candidate.firstName?.[0] || '')}{(candidate.lastName?.[0] || '')}</div>
                                    )}
                                </div>
                                <div className="candidate-identity-card">
                                    <h1>{fullName.toUpperCase()}</h1>
                                    <p><strong>Reg Number:</strong> {candidate.examinationNumber} <span>|</span> <strong>Workstation:</strong> {workstationIdentifier}</p>
                                </div>
                                <div className="candidate-instructions-card">
                                    <h2>EXAMINATION INSTRUCTIONS</h2>
                                    <ol>
                                        <li>Read all instructions carefully before starting the examination.</li>
                                        <li>Ensure your candidate details and workstation identifier are correct.</li>
                                        <li>Do not refresh the page or use browser back/forward buttons during the test.</li>
                                        <li>Answer each question by clicking an option or using keyboard keys A–D.</li>
                                        <li>Use <strong>N</strong> for Next and <strong>P</strong> for Previous.</li>
                                        <li>Use <strong>F</strong> to flag a question for review.</li>
                                        <li>Use <strong>S</strong> only when you are ready to submit the examination.</li>
                                        <li>The examination timer is always displayed at the top-right of the test screen.</li>
                                        <li>For technical issues, notify the invigilator immediately.</li>
                                    </ol>
                                </div>
                                <div className="candidate-stage-footer">
                                    <span>Powered by ExamGuru</span>
                                    <button type="button" className="candidate-start-button" onClick={handleStartFromInstructions} disabled={loading}>
                                        {loading ? 'Preparing Test…' : availableExam ? (availableExam.status === 'InProgress' ? 'Resume Test' : 'Start Test') : 'View Tests'}
                                    </button>
                                </div>
                            </section>
                        )}

                        {!showPasswordChange && activeDashboardTab === 'exams' && (
                            <section className="candidate-test-list">
                                <div className="candidate-list-heading">
                                    <div><span className="eyebrow">Assigned Tests</span><h2>My Examinations</h2></div>
                                    <button type="button" className="secondary-button" onClick={loadMyExams} disabled={loading}>Refresh</button>
                                </div>
                                {loading && <div className="empty-state">Loading examinations…</div>}
                                {!loading && exams.length === 0 && <div className="empty-state"><h3>No CBT examinations assigned</h3><p>Your CAOSCE examination, if assigned, is shown below.</p></div>}
                                {!loading && exams.length > 0 && (
                                    <div className="candidate-test-grid">
                                        {exams.map((exam) => (
                                            <article key={exam.allocationId} className="candidate-test-card">
                                                <div><span className={`status status-${exam.status.toLowerCase().replaceAll(' ', '-')}`}>{exam.status}</span><span className="exam-code">{exam.examinationCode}</span></div>
                                                <h3>{exam.examinationName}</h3>
                                                {exam.status === 'Pending' && <button type="button" className="candidate-start-button" onClick={() => startExam(exam.allocationId)}>Start Test</button>}
                                                {exam.status === 'InProgress' && <button type="button" className="candidate-start-button" onClick={() => startExam(exam.allocationId)}>Resume Test</button>}
                                                {exam.status === 'Completed' && <p className="completed-note">Examination submitted.</p>}
                                            </article>
                                        ))}
                                    </div>
                                )}
                                <div className="candidate-caosce-wrap">
                                    <CaosceCandidatePortal token={token} candidate={candidate} onLogout={onLogout} onMessage={setMessage} onError={setError} />
                                </div>
                            </section>
                        )}

                        {!showPasswordChange && activeDashboardTab === 'results' && (
                            <section className="candidate-test-list">
                                <div className="candidate-list-heading">
                                    <div><span className="eyebrow">Published Results</span><h2>My Results</h2></div>
                                    <button type="button" className="secondary-button" onClick={loadMyResults} disabled={resultsLoading}>Refresh</button>
                                </div>
                                {resultsLoading && <div className="empty-state">Loading results…</div>}
                                {!resultsLoading && results.length === 0 && <div className="empty-state"><h3>No published CBT results yet</h3><p>Published results will appear here.</p></div>}
                                {!resultsLoading && results.length > 0 && (
                                    <div className="candidate-results-grid">
                                        {results.map((result) => (
                                            <article key={result.sessionId || result.id} className="candidate-test-card">
                                                <span className={`status ${result.hasPassed ? 'status-passed' : 'status-failed'}`}>{result.hasPassed ? 'Passed' : 'Not Passed'}</span>
                                                <h3>{result.examinationName}</h3>
                                                <p><strong>{result.score} / {result.maximumScore}</strong> · {result.percentageScore}%</p>
                                                <p>Published: {formatDate(result.resultPublishedAtUtc)}</p>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}
                    </main>
                </div>
            </div>
        </div>
    )
}

export default CandidatePortal
