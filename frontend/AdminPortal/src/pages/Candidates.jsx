import { downloadCandidateCsv } from '../components/candidateCsvTemplate'
import CandidatePassword from '../components/CandidatePassword'
import { useEffect, useMemo, useState } from 'react'

function Candidates({ token, user }) {
  const [passwordCandidate, setPasswordCandidate] = useState(null)
  const [candidates, setCandidates] = useState([])
  const [institutions, setInstitutions] = useState([])
  const [programmes, setProgrammes] = useState([])
  const [periods, setPeriods] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [showCreateModal, setShowCreateModal] =
    useState(false)

  // =========================================================
  // BULK CANDIDATE IMPORT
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
  // ELIGIBILITY
  // =========================================================

  const [updatingEligibility, setUpdatingEligibility] =
    useState(null)

  const [selectedEligibility, setSelectedEligibility] =
    useState({})

  // =========================================================
  // CREATE FORM
  // =========================================================

  const [form, setForm] = useState({
    examinationNumber: '',
    registrationNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: '',
    phoneNumber: '',
    emailAddress: '',
    institutionId: '',
    programmeId: '',
    examinationPeriodId: '',
    password: '',
  })

  const roles = user?.roles || []

  const canManageCandidates =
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
  // API HELPERS
  // =========================================================

  function getHeaders(includeJson = false) {
    const headers = {
      Authorization: `Bearer ${token}`,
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
      return `${
        data?.message ||
        data?.Message ||
        data?.title ||
        fallback
      } ${data.detail}`
    }

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  async function request(url) {
    const response = await fetch(
      url,
      {
        headers: getHeaders(),
      }
    )

    const data =
      await readResponse(response)

    if (response.status === 401) {
      throw new Error(
        'Your session has expired. Please sign in again.'
      )
    }

    if (response.status === 403) {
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
  // LOAD PAGE
  // =========================================================

  async function loadPage() {
    setLoading(true)
    setError('')

    try {
      const [
        candidateData,
        institutionData,
        programmeData,
        periodData,
      ] = await Promise.all([
        request('/api/candidates'),
        request('/api/institutions'),
        request('/api/programmes'),
        request('/api/examination-periods'),
      ])

      setCandidates(
        Array.isArray(candidateData)
          ? candidateData
          : []
      )

      setInstitutions(
        Array.isArray(institutionData)
          ? institutionData
          : []
      )

      setProgrammes(
        Array.isArray(programmeData)
          ? programmeData
          : []
      )

      setPeriods(
        Array.isArray(periodData)
          ? periodData
          : []
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadCandidates() {
    try {
      const data =
        await request(
          '/api/candidates'
        )

      setCandidates(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  // =========================================================
  // FORM
  // =========================================================

  function updateForm(event) {
    const { name, value } =
      event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  function resetForm() {
    setForm({
      examinationNumber: '',
      registrationNumber: '',
      firstName: '',
      middleName: '',
      lastName: '',
      gender: '',
      phoneNumber: '',
      emailAddress: '',
      institutionId: '',
      programmeId: '',
      examinationPeriodId: '',
      password: '',
    })
  }

  function openCreateModal() {
    resetForm()

    setError('')
    setMessage('')

    setShowCreateModal(true)
  }

  function closeCreateModal() {
    if (saving) {
      return
    }

    setShowCreateModal(false)

    resetForm()
  }

  // =========================================================
  // IMPORT MODAL
  // =========================================================

  function openImportModal() {
    setImportFile(null)
    setImportResult(null)

    setError('')
    setMessage('')

    setShowImportModal(true)
  }

  function closeImportModal() {
    if (importing) {
      return
    }

    setShowImportModal(false)

    setImportFile(null)
    setImportResult(null)
  }

  function selectImportFile(event) {
    const file =
      event.target.files?.[0] ||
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
      extension !== 'xlsx' &&
      extension !== 'csv'
    ) {
      setImportFile(null)

      event.target.value = ''

      setError(
        'Select a valid Excel (.xlsx) or CSV (.csv) candidate import file.'
      )

      return
    }

    setImportFile(file)
  }

  // =========================================================
  // BULK IMPORT CANDIDATES
  // =========================================================

  async function importCandidates(
    event
  ) {
    event.preventDefault()

    if (!importFile) {
      setError(
        'Select a candidate import file.'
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
          '/api/candidates/import',
          {
            method: 'POST',

            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            body: formData,
          }
        )

      const data =
        await readResponse(response)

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
          'You do not have permission to import candidates.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to import candidates.'
          )
        )
      }

      setImportResult(data)

      const imported =
        data?.importedCount ??
        data?.imported ??
        data?.successfulCount ??
        0

      const rejected =
        data?.rejectedCount ??
        data?.rejected ??
        data?.failedCount ??
        data?.rejectedRows?.length ??
        data?.errors?.length ??
        0

      setMessage(
        rejected > 0
          ? `Candidate import completed. ${imported} imported and ${rejected} rejected.`
          : `Candidate import completed successfully. ${imported} candidate(s) imported.`
      )

      await loadCandidates()
    } catch (err) {
      setError(err.message)
    } finally {
      setImporting(false)
    }
  }

  // =========================================================
  // CREATE CANDIDATE
  // =========================================================

  async function createCandidate(
    event
  ) {
    event.preventDefault()

    if (
      !form.examinationNumber.trim()
    ) {
      setError(
        'Examination number is required.'
      )

      return
    }

    if (!form.firstName.trim()) {
      setError(
        'First name is required.'
      )

      return
    }

    if (!form.lastName.trim()) {
      setError(
        'Last name is required.'
      )

      return
    }

    if (!form.institutionId) {
      setError(
        'Select an institution.'
      )

      return
    }

    if (!form.programmeId) {
      setError(
        'Select a programme.'
      )

      return
    }

    if (
      !form.examinationPeriodId
    ) {
      setError(
        'Select an examination period.'
      )

      return
    }

    if (
      form.password.length < 4
    ) {
      setError(
        'Candidate password must contain at least 4 characters.'
      )

      return
    }

    setSaving(true)

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          '/api/candidates',
          {
            method: 'POST',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                examinationNumber:
                  form.examinationNumber.trim(),

                registrationNumber:
                  form.registrationNumber.trim() ||
                  null,

                firstName:
                  form.firstName.trim(),

                middleName:
                  form.middleName.trim() ||
                  null,

                lastName:
                  form.lastName.trim(),

                gender:
                  form.gender ||
                  null,

                phoneNumber:
                  form.phoneNumber.trim() ||
                  null,

                emailAddress:
                  form.emailAddress.trim() ||
                  null,

                institutionId:
                  form.institutionId,

                programmeId:
                  form.programmeId,

                examinationPeriodId:
                  form.examinationPeriodId,

                password:
                  form.password,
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
          'You do not have permission to create candidates.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to create candidate.'
          )
        )
      }

      setShowCreateModal(false)

      resetForm()

      setMessage(
        `${data.firstName} ${data.lastName} was created successfully.`
      )

      await loadCandidates()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // UPDATE ELIGIBILITY
  // =========================================================

  async function changeEligibility(
    candidateId,
    status
  ) {
    const eligibilityStatus =
      Number(status)

    if (
      !Number.isInteger(
        eligibilityStatus
      ) ||
      eligibilityStatus < 0 ||
      eligibilityStatus > 5
    ) {
      setError(
        'Select a valid eligibility status.'
      )

      return
    }

    setUpdatingEligibility(
      candidateId
    )

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/candidates/${candidateId}/eligibility`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                eligibilityStatus,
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
          'You do not have permission to change candidate eligibility.'
        )
      }

      if (
        response.status ===
        404
      ) {
        throw new Error(
          'Candidate was not found.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to update candidate eligibility.'
          )
        )
      }

      const returnedStatus =
        data?.eligibilityStatus ??
        eligibilityStatus

      setMessage(
        `Candidate eligibility changed to ${getEligibilityText(
          returnedStatus
        )}.`
      )

      setSelectedEligibility(
        (current) => {
          const updated = {
            ...current,
          }

          delete updated[
            candidateId
          ]

          return updated
        }
      )

      await loadCandidates()
    } catch (err) {
      setError(err.message)
    } finally {
      setUpdatingEligibility(
        null
      )
    }
  }

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function getFullName(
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

  function getInitials(
    candidate
  ) {
    const first =
      candidate.firstName?.[0] ||
      ''

    const last =
      candidate.lastName?.[0] ||
      ''

    return (
      `${first}${last}`.toUpperCase() ||
      'CA'
    )
  }

  function getEligibilityText(
    value
  ) {
    if (
      value === null ||
      value === undefined
    ) {
      return 'Unknown'
    }

    const eligibilityStatuses = {
      0: 'Pending Review',
      1: 'Eligible',
      2: 'Not Eligible',
      3: 'Suspended',
      4: 'Withdrawn',
      5: 'Deferred',
    }

    if (
      typeof value ===
      'number'
    ) {
      return (
        eligibilityStatuses[
          value
        ] ??
        `Status ${value}`
      )
    }

    if (
      typeof value ===
        'string' &&
      value.trim() !== '' &&
      !Number.isNaN(
        Number(value)
      )
    ) {
      const numericValue =
        Number(value)

      return (
        eligibilityStatuses[
          numericValue
        ] ??
        `Status ${value}`
      )
    }

    const stringStatuses = {
      PendingReview:
        'Pending Review',

      Eligible:
        'Eligible',

      NotEligible:
        'Not Eligible',

      Suspended:
        'Suspended',

      Withdrawn:
        'Withdrawn',

      Deferred:
        'Deferred',
    }

    return (
      stringStatuses[value] ??
      value
    )
  }

  function getEligibilityClass(
    value
  ) {
    const text =
      String(
        getEligibilityText(
          value
        )
      )
        .toLowerCase()
        .replace(/\s+/g, '')

    if (text === 'eligible') {
      return 'eligible'
    }

    if (
      text ===
        'noteligible' ||
      text ===
        'suspended' ||
      text ===
        'withdrawn'
    ) {
      return 'ineligible'
    }

    return 'pending'
  }

  function getEligibilityValue(
    value
  ) {
    if (
      value === null ||
      value === undefined
    ) {
      return 0
    }

    if (
      typeof value ===
      'number'
    ) {
      return value
    }

    if (
      String(value).trim() !==
        '' &&
      !Number.isNaN(
        Number(value)
      )
    ) {
      return Number(value)
    }

    const values = {
      PendingReview: 0,
      Eligible: 1,
      NotEligible: 2,
      Suspended: 3,
      Withdrawn: 4,
      Deferred: 5,
    }

    return values[value] ?? 0
  }

  // =========================================================
  // STATISTICS
  // =========================================================

  const activeCandidates =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            String(
              candidate.status
            ).toLowerCase() ===
            'active'
        ),
      [candidates]
    )

  const passwordChangeRequired =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            candidate.mustChangePassword
        ),
      [candidates]
    )

  const eligibleCandidates =
    useMemo(
      () =>
        candidates.filter(
          (candidate) =>
            getEligibilityValue(
              candidate.eligibilityStatus
            ) === 1
        ),
      [candidates]
    )

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="candidates-page">
      {passwordCandidate && <CandidatePassword key={passwordCandidate.id} token={token} candidate={passwordCandidate} onClose={() => setPasswordCandidate(null)} onSaved={() => loadPage()} />}
      <section className="candidates-hero">
        <div>
          <span className="eyebrow">
            Candidate Management
          </span>

          <h1>
            Candidates
          </h1>

          <p>
            Manage candidate examination
            accounts, registration information
            and examination eligibility.
          </p>
        </div>

        <div className="candidate-header-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={loadPage}
            disabled={loading}
          >
            {loading
              ? 'Refreshing...'
              : 'Refresh'}
          </button>

          {canManageCandidates && (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={
                  openImportModal
                }
              >
                Import Candidates
              </button>

              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateModal
                }
              >
                + Create Candidate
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
            ♙
          </div>

          <div>
            <span>
              Total Candidates
            </span>

            <strong>
              {candidates.length}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon green">
            ●
          </div>

          <div>
            <span>
              Active
            </span>

            <strong>
              {
                activeCandidates.length
              }
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon green">
            ✓
          </div>

          <div>
            <span>
              Eligible
            </span>

            <strong>
              {
                eligibleCandidates.length
              }
            </strong>
          </div>
        </article>

      </section>

      <section className="admin-section-card">
        <div className="admin-section-heading">
          <div>
            <span className="eyebrow">
              Candidate Directory
            </span>

            <h2>
              Registered candidates
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">
            Loading candidates...
          </div>
        ) : candidates.length ===
          0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              ♙
            </div>

            <h3>
              No candidates
            </h3>

            <p>
              Candidate accounts will
              appear here after they are
              registered.
            </p>
          </div>
        ) : (
          <div className="session-table-wrap">
            <table className="session-table candidate-table">
              <thead>
                <tr>
                  <th>
                    Candidate
                  </th>

                  <th>
                    Examination No.
                  </th>

                  <th>
                    Registration No.
                  </th>

                  <th>
                    Contact
                  </th>

                  <th>
                    Eligibility
                  </th>

                  <th>
                    Status
                  </th>



                  {canManageCandidates && (
                    <th>
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {candidates.map(
                  (candidate) => {
                    const currentEligibility =
                      getEligibilityValue(
                        candidate
                          .eligibilityStatus
                      )

                    const selectedValue =
                      selectedEligibility[
                        candidate.id
                      ] ??
                      currentEligibility

                    const hasChanged =
                      Number(
                        selectedValue
                      ) !==
                      currentEligibility

                    return (
                      <tr
                        key={
                          candidate.id
                        }
                      >
                        <td>
                          <div className="candidate-cell">
                            <div className="candidate-avatar">
                              {getInitials(
                                candidate
                              )}
                            </div>

                            <div>
                              <strong>
                                {getFullName(
                                  candidate
                                )}
                              </strong>

                              <span className="table-subtext">
                                {candidate.emailAddress ||
                                  'No email address'}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <strong>
                            {
                              candidate
                                .examinationNumber
                            }
                          </strong>
                        </td>

                        <td>
                          {candidate.registrationNumber ||
                            '—'}
                        </td>

                        <td>
                          <div className="candidate-contact">
                            <span>
                              {candidate.phoneNumber ||
                                '—'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`candidate-eligibility ${getEligibilityClass(
                              candidate.eligibilityStatus
                            )}`}
                          >
                            {getEligibilityText(
                              candidate.eligibilityStatus
                            )}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`candidate-status ${
                              String(
                                candidate.status
                              ).toLowerCase() ===
                              'active'
                                ? 'active'
                                : 'inactive'
                            }`}
                          >
                            {
                              candidate
                                .status
                            }
                          </span>
                        </td>


                        {canManageCandidates && (
                          <td>
                            <div className="candidate-eligibility-action">
                              <button type="button" className="small-action-button" onClick={() => setPasswordCandidate(candidate)}>Password…</button>
                              <select
                                value={
                                  selectedValue
                                }
                                disabled={
                                  updatingEligibility ===
                                  candidate.id
                                }
                                onChange={(
                                  event
                                ) =>
                                  setSelectedEligibility(
                                    (
                                      current
                                    ) => ({
                                      ...current,

                                      [candidate.id]:
                                        Number(
                                          event
                                            .target
                                            .value
                                        ),
                                    })
                                  )
                                }
                              >
                                <option value={0}>
                                  Pending Review
                                </option>

                                <option value={1}>
                                  Eligible
                                </option>

                                <option value={2}>
                                  Not Eligible
                                </option>

                                <option value={3}>
                                  Suspended
                                </option>

                                <option value={4}>
                                  Withdrawn
                                </option>

                                <option value={5}>
                                  Deferred
                                </option>
                              </select>

                              <button
                                type="button"
                                className="small-action-button"
                                disabled={
                                  !hasChanged ||
                                  updatingEligibility ===
                                    candidate.id
                                }
                                onClick={() =>
                                  changeEligibility(
                                    candidate.id,
                                    selectedValue
                                  )
                                }
                              >
                                {updatingEligibility ===
                                candidate.id
                                  ? 'Saving...'
                                  : 'Update'}
                              </button>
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
          CREATE CANDIDATE MODAL
          ===================================================== */}

      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card candidate-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  New Candidate
                </span>

                <h2>
                  Create Candidate
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeCreateModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                createCandidate
              }
            >
              <div className="candidate-form-grid">
                <div>
                  <label>
                    Examination Number *
                  </label>

                  <input
                    name="examinationNumber"
                    value={
                      form.examinationNumber
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="e.g. MSN20260010"
                    required
                  />
                </div>

                <div>
                  <label>
                    Registration Number
                  </label>

                  <input
                    name="registrationNumber"
                    value={
                      form.registrationNumber
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="Registration number"
                  />
                </div>

                <div>
                  <label>
                    First Name *
                  </label>

                  <input
                    name="firstName"
                    value={
                      form.firstName
                    }
                    onChange={
                      updateForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Middle Name
                  </label>

                  <input
                    name="middleName"
                    value={
                      form.middleName
                    }
                    onChange={
                      updateForm
                    }
                  />
                </div>

                <div>
                  <label>
                    Last Name *
                  </label>

                  <input
                    name="lastName"
                    value={
                      form.lastName
                    }
                    onChange={
                      updateForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Gender
                  </label>

                  <select
                    name="gender"
                    value={
                      form.gender
                    }
                    onChange={
                      updateForm
                    }
                  >
                    <option value="">
                      Select gender
                    </option>

                    <option value="Male">
                      Male
                    </option>

                    <option value="Female">
                      Female
                    </option>
                  </select>
                </div>

                <div>
                  <label>
                    Phone Number
                  </label>

                  <input
                    name="phoneNumber"
                    value={
                      form.phoneNumber
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="Phone number"
                  />
                </div>

                <div>
                  <label>
                    Email Address
                  </label>

                  <input
                    type="email"
                    name="emailAddress"
                    value={
                      form.emailAddress
                    }
                    onChange={
                      updateForm
                    }
                    placeholder="candidate@example.com"
                  />
                </div>

                <div>
                  <label>
                    Institution *
                  </label>

                  <select
                    name="institutionId"
                    value={
                      form.institutionId
                    }
                    onChange={
                      updateForm
                    }
                    required
                  >
                    <option value="">
                      Select institution
                    </option>

                    {institutions.map(
                      (
                        institution
                      ) => (
                        <option
                          key={
                            institution.id
                          }
                          value={
                            institution.id
                          }
                        >
                          {
                            institution.name
                          }
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label>
                    Programme *
                  </label>

                  <select
                    name="programmeId"
                    value={
                      form.programmeId
                    }
                    onChange={
                      updateForm
                    }
                    required
                  >
                    <option value="">
                      Select programme
                    </option>

                    {programmes.map(
                      (
                        programme
                      ) => (
                        <option
                          key={
                            programme.id
                          }
                          value={
                            programme.id
                          }
                        >
                          {
                            programme.name
                          }
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label>
                    Examination Period *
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
                          {period.name}
                          {period.year
                            ? ` (${period.year})`
                            : ''}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label>
                    Password *
                  </label>

                  <input
                    type="password"
                    name="password"
                    value={
                      form.password
                    }
                    onChange={
                      updateForm
                    }
                    minLength="4"
                    autoComplete="new-password"
                    placeholder="Minimum 4 characters"
                    required
                  />
                </div>
              </div>

              <div className="candidate-password-note">
                The candidate will be
                required to change this
                password after signing in.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeCreateModal
                  }
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Creating...'
                    : 'Create Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          IMPORT CANDIDATES MODAL
          ===================================================== */}

      {showImportModal && (
        <div className="modal-backdrop">
          <div className="modal-card candidate-import-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Bulk Registration
                </span>

                <h2>
                  Import Candidates
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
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

            <p>
              Upload an Excel or CSV file
              containing candidate
              registration records.
            </p>

            <p>
              Each valid candidate will
              be created with an initial
              password and will be
              required to change it after
              signing in.
            </p>

            <div className="candidate-template-actions">
              <button type="button" className="small-action-button" onClick={() => downloadCandidateCsv(true)}>Download sample CSV</button>
              <button type="button" className="small-action-button" onClick={() => downloadCandidateCsv(false)}>Download blank CSV template</button>
            </div>
            <p>Replace every sample value. InstitutionCode and ProgrammeCode must match existing codes; ExaminationPeriodName and ExaminationPeriodYear must match an existing period. Give each candidate a unique initial password of at least 4 characters. Save as CSV UTF-8 and keep examination/phone numbers formatted as text.</p>
            <form
              onSubmit={
                importCandidates
              }
            >
              <label>
                Candidate File *
              </label>

              <input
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

              <span className="table-subtext">
                Supported formats:
                Excel (.xlsx) and CSV
                (.csv)
              </span>

              {importFile && (
                <div className="candidate-password-note">
                  Selected file:{' '}
                  <strong>
                    {importFile.name}
                  </strong>
                  {' · '}
                  {(
                    importFile.size /
                    1024
                  ).toFixed(1)}
                  {' KB'}
                </div>
              )}

              <p>
                Make sure the
                spreadsheet follows the
                required candidate
                import column format
                before uploading it.
              </p>

              {importResult && (
                <div className="import-result-summary">
                  <h3>
                    Import Result
                  </h3>

                  <p>
                    Imported:{' '}
                    <strong>
                      {importResult.imported ??
                        importResult.importedCount ??
                        0}
                    </strong>
                  </p>

                  <p>
                    Rejected:{' '}
                    <strong>
                      {importResult.rejected ??
                        importResult.rejectedCount ??
                        importResult.rejectedRows?.length ??
                        0}
                    </strong>
                  </p>

                  {Array.isArray(
                    importResult.rejectedRows
                  ) &&
                    importResult
                      .rejectedRows
                      .length > 0 && (
                      <div className="import-rejection-list">
                        <h4>
                          Rejected Rows
                        </h4>

                        {importResult.rejectedRows.map(
                          (
                            rejected,
                            index
                          ) => (
                            <div
                              key={`${rejected.rowNumber}-${index}`}
                              className="import-rejection-item"
                            >
                              <strong>
                                Row{' '}
                                {
                                  rejected.rowNumber
                                }
                                {rejected.examinationNumber
                                  ? ` · ${rejected.examinationNumber}`
                                  : ''}
                              </strong>

                              {rejected.candidateName && (
                                <span className="table-subtext">
                                  {
                                    rejected.candidateName
                                  }
                                </span>
                              )}

                              {Array.isArray(
                                rejected.errors
                              ) &&
                                rejected.errors.map(
                                  (
                                    item,
                                    errorIndex
                                  ) => (
                                    <div
                                      key={
                                        errorIndex
                                      }
                                      className="table-subtext"
                                    >
                                      •{' '}
                                      {
                                        item
                                      }
                                    </div>
                                  )
                                )}
                            </div>
                          )
                        )}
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
                    : 'Import Candidates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Candidates