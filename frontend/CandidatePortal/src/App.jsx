import { useEffect, useState } from 'react'
import './App.css'

import CandidatePortal from './CandidatePortal'

function App() {
    const [passwordRequired, setPasswordRequired] = useState(true)
    useEffect(() => {
        let alive = true
        const load = () => fetch('/api/branding', { cache: 'no-store' })
            .then(r => { if (!r.ok) throw new Error(); return r.json() })
            .then(data => { if (alive) setPasswordRequired(data.candidatePasswordRequired !== false) })
            .catch(() => { if (alive) setPasswordRequired(true) })
        load()
        window.addEventListener('focus', load)
        return () => { alive = false; window.removeEventListener('focus', load) }
    }, [])

    const [token, setToken] = useState(
        localStorage.getItem(
            'candidateToken'
        ) || ''
    )

    const [candidate, setCandidate] =
        useState(() => {
            const saved =
                localStorage.getItem(
                    'candidate'
                )

            return saved
                ? JSON.parse(saved)
                : null
        })

    const [
        examinationNumber,
        setExaminationNumber,
    ] = useState('')

    const [password, setPassword] =
        useState('')

    const [loading, setLoading] =
        useState(false)

    const [error, setError] =
        useState('')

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
    // LOGIN
    // =====================================================

    async function login(event) {
        event.preventDefault()

        setLoading(true)
        setError('')

        try {
            const response =
                await fetch(
                    '/api/auth/candidate-login',
                    {
                        method:
                            'POST',

                        headers: {
                            'Content-Type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                examinationNumber,
                                password: passwordRequired ? password : '',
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
                        'Unable to sign in. Please check your examination number and password.'
                    )
                )
            }

            localStorage.setItem(
                'candidateToken',
                data.accessToken
            )

            localStorage.setItem(
                'candidate',
                JSON.stringify(
                    data.candidate
                )
            )

            setToken(
                data.accessToken
            )

            setCandidate(
                data.candidate
            )

            setPassword('')
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoading(false)
        }
    }

    // =====================================================
    // LOGOUT
    // =====================================================

    function logout() {
        localStorage.removeItem(
            'candidateToken'
        )

        localStorage.removeItem(
            'candidate'
        )

        localStorage.removeItem(
            'currentExamSession'
        )

        // Do NOT remove:
        // examGuruWorkstationIdentifier

        setToken('')
        setCandidate(null)

        setExaminationNumber('')
        setPassword('')
        setError('')
    }

    // =====================================================
    // UPDATE CANDIDATE
    //
    // CandidatePortal will use this after password change.
    // =====================================================

    function updateCandidate(
        updatedCandidate
    ) {
        localStorage.setItem(
            'candidate',
            JSON.stringify(
                updatedCandidate
            )
        )

        setCandidate(
            updatedCandidate
        )
    }

    // =====================================================
    // AUTHENTICATED PORTAL
    // =====================================================

    if (
        token &&
        candidate
    ) {
        return (
            <CandidatePortal
                token={token}
                candidate={candidate}
                onLogout={logout}
                onCandidateUpdated={
                    updateCandidate
                }
            />
        )
    }

    // =====================================================
    // LOGIN SCREEN
    // =====================================================

    return (
        <div className="login-page">
            <div className="login-left">
                <div className="brand">
                    <div className="brand-mark">
                        EG
                    </div>

                    <div>
                        <h1>
                            ExamGuru
                        </h1>

                        <p>
                            Candidate Portal
                        </p>
                    </div>
                </div>

                <div className="welcome-content">
                    <span className="eyebrow">
                        Secure Examination Platform
                    </span>

                    <h2>
                        Your examination journey,
                        simplified.
                    </h2>

                    <p>
                        Sign in to view your assigned
                        examinations, start your exam and
                        access published results.
                    </p>
                </div>

                <div className="login-footer">
                    ExamGuru Examination Management System
                </div>
            </div>

            <div className="login-right">
                <form
                    className="login-card"
                    onSubmit={login}
                >
                    <div className="mobile-brand">
                        <div className="brand-mark">
                            EG
                        </div>

                        <strong>
                            ExamGuru
                        </strong>
                    </div>

                    <span className="eyebrow">
                        Candidate Access
                    </span>

                    <h2>
                        Welcome back
                    </h2>

                    <p className="form-intro">
                        {passwordRequired ? 'Enter your examination number and password to continue.' : 'Enter your examination number to continue.'}
                    </p>

                    {error && (
                        <div className="alert error">
                            {error}
                        </div>
                    )}

                    <label>
                        Examination Number
                    </label>

                    <input
                        type="text"
                        value={
                            examinationNumber
                        }
                        onChange={
                            (event) =>
                                setExaminationNumber(
                                    event.target.value
                                )
                        }
                        placeholder="e.g. MSN20260004"
                        autoComplete="username"
                        required
                    />

                    {passwordRequired && <>
                    <label>
                        Password
                    </label>

                    <input
                        type="password"
                        value={
                            password
                        }
                        onChange={
                            (event) =>
                                setPassword(
                                    event.target.value
                                )
                        }
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                    />

                    </>}

                    <button
                        className="primary-button"
                        type="submit"
                        disabled={
                            loading
                        }
                    >
                        {loading
                            ? 'Signing in...'
                            : 'Sign in to Candidate Portal'}
                    </button>

                    <p className="security-note">
                        Your login and examination activity
                        are securely recorded.
                    </p>
                </form>
            </div>
        </div>
    )
}

export default App