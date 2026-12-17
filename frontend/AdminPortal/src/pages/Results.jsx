import { useEffect, useMemo, useState } from 'react'

function Results({ token, user }) {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionSessionId, setActionSessionId] =
    useState(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [examinationFilter, setExaminationFilter] =
    useState('')
  const [candidateSearch, setCandidateSearch] =
    useState('')
  const [resultFilter, setResultFilter] =
    useState('')
  const [publicationFilter, setPublicationFilter] =
    useState('')

  const [showDetailsModal, setShowDetailsModal] =
    useState(false)
  const [details, setDetails] = useState(null)
  const [loadingDetails, setLoadingDetails] =
    useState(false)

  // =========================================================
  // EXPORT / DOWNLOAD STATE
  // =========================================================

  const [exportingType, setExportingType] =
    useState(null)

  const [
    downloadingSessionId,
    setDownloadingSessionId,
  ] = useState(null)

  const roles = user?.roles || []

  const canManagePublication =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadResults()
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

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  // =========================================================
  // FILE DOWNLOAD HELPER
  // =========================================================

  async function downloadFile(
    url,
    fallbackFileName
  ) {
    const response = await fetch(url, {
      headers: getHeaders(),
    })

    if (response.status === 401) {
      throw new Error(
        'Your session has expired. Please sign in again.'
      )
    }

    if (response.status === 403) {
      throw new Error(
        'You do not have permission to download this result.'
      )
    }

    if (response.status === 404) {
      throw new Error(
        'The requested result file could not be found.'
      )
    }

    if (!response.ok) {
      const data =
        await readResponse(response)

      throw new Error(
        getErrorMessage(
          data,
          'Unable to download the requested result file.'
        )
      )
    }

    const blob =
      await response.blob()

    if (!blob || blob.size === 0) {
      throw new Error(
        'The server returned an empty result file.'
      )
    }

    const disposition =
      response.headers.get(
        'content-disposition'
      )

    let fileName =
      fallbackFileName

    if (disposition) {
      const utfMatch =
        disposition.match(
          /filename\*=UTF-8''([^;]+)/i
        )

      const normalMatch =
        disposition.match(
          /filename="?([^";]+)"?/i
        )

      const matchedName =
        utfMatch?.[1] ||
        normalMatch?.[1]

      if (matchedName) {
        try {
          fileName =
            decodeURIComponent(
              matchedName.replace(
                /"/g,
                ''
              )
            )
        } catch {
          fileName =
            matchedName.replace(
              /"/g,
              ''
            )
        }
      }
    }

    const objectUrl =
      window.URL.createObjectURL(
        blob
      )

    const anchor =
      document.createElement('a')

    anchor.href = objectUrl
    anchor.download = fileName

    document.body.appendChild(
      anchor
    )

    anchor.click()
    anchor.remove()

    window.setTimeout(() => {
      window.URL.revokeObjectURL(
        objectUrl
      )
    }, 1000)
  }

  // =========================================================
  // LOAD RESULTS
  // =========================================================

  async function loadResults() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        '/api/results',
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
          'You do not have permission to view examination results.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to load examination results.'
          )
        )
      }

      setResults(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // =========================================================
  // EXPORT RESULTS
  // =========================================================

  async function exportResults(type) {
    setExportingType(type)
    setError('')
    setMessage('')

    try {
      const query =
        examinationFilter
          ? `?examinationId=${encodeURIComponent(
              examinationFilter
            )}`
          : ''

      const extension =
        type === 'excel'
          ? 'xlsx'
          : 'pdf'

      await downloadFile(
        `/api/results/export/${type}${query}`,
        `ExamGuru-Results.${extension}`
      )

      setMessage(
        type === 'excel'
          ? 'Excel result export downloaded successfully.'
          : 'PDF result export downloaded successfully.'
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setExportingType(null)
    }
  }

  // =========================================================
  // INDIVIDUAL RESULT PDF
  // =========================================================

  async function downloadResultPdf(
    result
  ) {
    if (!result?.sessionId) {
      return
    }

    setDownloadingSessionId(
      result.sessionId
    )

    setError('')
    setMessage('')

    try {
      await downloadFile(
        `/api/results/${result.sessionId}/pdf`,
        `Result-${
          result.examinationNumber ||
          'Candidate'
        }.pdf`
      )

      setMessage(
        `Result PDF for ${result.candidateName} downloaded successfully.`
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setDownloadingSessionId(
        null
      )
    }
  }

  // =========================================================
  // DOWNLOAD PDF FROM DETAILS
  // =========================================================

  async function downloadDetailsPdf() {
    if (!details?.sessionId) {
      return
    }

    setDownloadingSessionId(
      details.sessionId
    )

    setError('')
    setMessage('')

    try {
      await downloadFile(
        `/api/results/${details.sessionId}/pdf`,
        `Result-${
          details.examinationNumber ||
          'Candidate'
        }.pdf`
      )

      setMessage(
        `Result PDF for ${details.candidateName} downloaded successfully.`
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setDownloadingSessionId(
        null
      )
    }
  }

  // =========================================================
  // EXAMINATIONS FOR FILTER
  // =========================================================

  const examinations =
    useMemo(() => {
      const values =
        new Map()

      results.forEach(
        (result) => {
          if (
            !values.has(
              result.examinationId
            )
          ) {
            values.set(
              result.examinationId,
              {
                id:
                  result.examinationId,
                name:
                  result.examinationName,
                code:
                  result.examinationCode,
              }
            )
          }
        }
      )

      return Array.from(
        values.values()
      ).sort((a, b) =>
        (a.name || '').localeCompare(
          b.name || ''
        )
      )
    }, [results])

  // =========================================================
  // FILTER RESULTS
  // =========================================================

  const filteredResults =
    useMemo(() => {
      const search =
        candidateSearch
          .trim()
          .toLowerCase()

      return results.filter(
        (result) => {
          if (
            examinationFilter &&
            result.examinationId !==
              examinationFilter
          ) {
            return false
          }

          if (search) {
            const searchable = [
              result.candidateName,
              result.examinationNumber,
              result.examinationName,
              result.examinationCode,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()

            if (
              !searchable.includes(
                search
              )
            ) {
              return false
            }
          }

          if (
            resultFilter ===
              'passed' &&
            !result.hasPassed
          ) {
            return false
          }

          if (
            resultFilter ===
              'failed' &&
            result.hasPassed
          ) {
            return false
          }

          if (
            publicationFilter ===
              'published' &&
            !result.isResultPublished
          ) {
            return false
          }

          if (
            publicationFilter ===
              'unpublished' &&
            result.isResultPublished
          ) {
            return false
          }

          return true
        }
      )
    }, [
      results,
      examinationFilter,
      candidateSearch,
      resultFilter,
      publicationFilter,
    ])

  function clearFilters() {
    setExaminationFilter('')
    setCandidateSearch('')
    setResultFilter('')
    setPublicationFilter('')
  }

  // =========================================================
  // STATISTICS
  // =========================================================

  const passedCount =
    useMemo(
      () =>
        results.filter(
          (result) =>
            result.hasPassed
        ).length,
      [results]
    )

  const failedCount =
    useMemo(
      () =>
        results.filter(
          (result) =>
            !result.hasPassed
        ).length,
      [results]
    )

  const publishedCount =
    useMemo(
      () =>
        results.filter(
          (result) =>
            result.isResultPublished
        ).length,
      [results]
    )

  // =========================================================
  // RESULT DETAILS
  // =========================================================

  async function openDetails(
    result
  ) {
    setLoadingDetails(true)
    setDetails(null)
    setError('')
    setMessage('')
    setShowDetailsModal(true)

    try {
      const response =
        await fetch(
          `/api/results/${result.sessionId}/details`,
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
          'You do not have permission to view result details.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to load result details.'
          )
        )
      }

      setDetails(data)
    } catch (err) {
      setError(err.message)
      setShowDetailsModal(
        false
      )
    } finally {
      setLoadingDetails(
        false
      )
    }
  }

  function closeDetailsModal() {
    if (
      loadingDetails ||
      downloadingSessionId
    ) {
      return
    }

    setShowDetailsModal(
      false
    )

    setDetails(null)
  }

  // =========================================================
  // PUBLISH / UNPUBLISH
  // =========================================================

  async function changePublication(
    result,
    publish
  ) {
    const action =
      publish
        ? 'publish'
        : 'unpublish'

    const confirmed =
      window.confirm(
        `Are you sure you want to ${action} the result for ${result.candidateName}?`
      )

    if (!confirmed) {
      return
    }

    setActionSessionId(
      result.sessionId
    )

    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/results/${result.sessionId}/${
            publish
              ? 'publish'
              : 'unpublish'
          }`,
          {
            method: 'PATCH',
            headers:
              getHeaders(true),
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
          'You do not have permission to change result publication.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            `Unable to ${action} result.`
          )
        )
      }

      setMessage(
        data?.message ||
          data?.Message ||
          `Result ${
            publish
              ? 'published'
              : 'unpublished'
          } successfully.`
      )

      await loadResults()
    } catch (err) {
      setError(err.message)
    } finally {
      setActionSessionId(
        null
      )
    }
  }

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function formatNumber(
    value,
    decimals = 2
  ) {
    const number =
      Number(value)

    if (
      Number.isNaN(number)
    ) {
      return '—'
    }

    if (
      Number.isInteger(
        number
      )
    ) {
      return number.toString()
    }

    return number
      .toFixed(decimals)
      .replace(/\.?0+$/, '')
  }

  function formatPercentage(
    value
  ) {
    const number =
      Number(value)

    if (
      Number.isNaN(number)
    ) {
      return '—'
    }

    return `${formatNumber(
      number,
      2
    )}%`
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

  function getInitials(name) {
    if (!name) {
      return 'CA'
    }

    const parts = name
      .trim()
      .split(/\s+/)
      .filter(Boolean)

    if (
      parts.length === 1
    ) {
      return parts[0]
        .slice(0, 2)
        .toUpperCase()
    }

    return `${parts[0][0]}${
      parts[
        parts.length - 1
      ][0]
    }`.toUpperCase()
  }

  function getAnswerText(
    question
  ) {
    if (
      !question?.candidateAnswer
    ) {
      return 'Not answered'
    }

    return (
      question
        .candidateAnswer
        .selectedOptionText ||
      'Not answered'
    )
  }

  function getCorrectAnswerText(
    question
  ) {
    const options =
      question?.correctOptions ||
      []

    if (!options.length) {
      return '—'
    }

    return options
      .map(
        (option) =>
          option.optionText
      )
      .join(', ')
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="results-page">
      <section className="results-hero">
        <div>
          <span className="eyebrow">
            Examination Results
          </span>

          <h1>
            Results Management
          </h1>

          <p>
            Review candidate
            performance, inspect
            examination answers,
            export reports and control
            publication of completed
            examination results.
          </p>
        </div>

        <div className="results-header-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={loadResults}
            disabled={
              loading ||
              Boolean(
                exportingType
              )
            }
          >
            {loading
              ? 'Refreshing...'
              : 'Refresh'}
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              exportResults(
                'excel'
              )
            }
            disabled={
              loading ||
              Boolean(
                exportingType
              )
            }
          >
            {exportingType ===
            'excel'
              ? 'Exporting...'
              : 'Export Excel'}
          </button>

          <button
            type="button"
            className="primary-button compact"
            onClick={() =>
              exportResults(
                'pdf'
              )
            }
            disabled={
              loading ||
              Boolean(
                exportingType
              )
            }
          >
            {exportingType ===
            'pdf'
              ? 'Exporting...'
              : 'Export PDF'}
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

      <section className="admin-stats-grid">
        <article className="admin-stat-card">
          <div className="stat-icon blue">
            ∑
          </div>

          <div>
            <span>
              Submitted Results
            </span>

            <strong>
              {results.length}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon green">
            ✓
          </div>

          <div>
            <span>
              Passed
            </span>

            <strong>
              {passedCount}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon red">
            ×
          </div>

          <div>
            <span>
              Failed
            </span>

            <strong>
              {failedCount}
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-icon purple">
            ↗
          </div>

          <div>
            <span>
              Published
            </span>

            <strong>
              {publishedCount}
            </strong>
          </div>
        </article>
      </section>

      <section className="admin-section-card">
        <div className="admin-section-heading results-section-heading">
          <div>
            <span className="eyebrow">
              Result Directory
            </span>

            <h2>
              Submitted examination
              results
            </h2>
          </div>

          <span className="results-count">
            {
              filteredResults.length
            }{' '}
            {filteredResults.length ===
            1
              ? 'result'
              : 'results'}
          </span>
        </div>

        <div className="results-filters">
          <input
            className="results-search-input"
            type="search"
            value={
              candidateSearch
            }
            onChange={(event) =>
              setCandidateSearch(
                event.target.value
              )
            }
            placeholder="Search candidate or exam no."
          />

          <select
            className="results-filter-select"
            value={
              examinationFilter
            }
            onChange={(event) =>
              setExaminationFilter(
                event.target.value
              )
            }
          >
            <option value="">
              All examinations
            </option>

            {examinations.map(
              (examination) => (
                <option
                  key={
                    examination.id
                  }
                  value={
                    examination.id
                  }
                >
                  {
                    examination.name
                  }
                  {examination.code
                    ? ` (${examination.code})`
                    : ''}
                </option>
              )
            )}
          </select>

          <select
            className="results-filter-select"
            value={resultFilter}
            onChange={(event) =>
              setResultFilter(
                event.target.value
              )
            }
          >
            <option value="">
              Pass & fail
            </option>

            <option value="passed">
              Passed
            </option>

            <option value="failed">
              Failed
            </option>
          </select>

          <select
            className="results-filter-select"
            value={
              publicationFilter
            }
            onChange={(event) =>
              setPublicationFilter(
                event.target.value
              )
            }
          >
            <option value="">
              All publication states
            </option>

            <option value="published">
              Published
            </option>

            <option value="unpublished">
              Unpublished
            </option>
          </select>

          <button
            type="button"
            className="results-clear-filters"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            Loading examination
            results...
          </div>
        ) : filteredResults.length ===
          0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              ∑
            </div>

            <h3>
              No results found
            </h3>

            <p>
              Submitted examination
              results will appear here.
            </p>
          </div>
        ) : (
          <div className="session-table-wrap">
            <table className="session-table results-table">
              <thead>
                <tr>
                  <th>
                    Candidate
                  </th>
                  <th>
                    Examination
                  </th>
                  <th>Score</th>
                  <th>
                    Percentage
                  </th>
                  <th>
                    Outcome
                  </th>
                  <th>
                    Publication
                  </th>
                  <th>
                    Submitted
                  </th>
                  <th>
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredResults.map(
                  (result) => {
                    const busy =
                      actionSessionId ===
                      result.sessionId

                    const downloading =
                      downloadingSessionId ===
                      result.sessionId

                    return (
                      <tr
                        key={
                          result.sessionId
                        }
                      >
                        <td>
                          <div className="candidate-cell">
                            <div className="candidate-avatar">
                              {getInitials(
                                result.candidateName
                              )}
                            </div>

                            <div>
                              <strong>
                                {
                                  result.candidateName
                                }
                              </strong>

                              <span className="table-subtext">
                                {
                                  result.examinationNumber
                                }
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <strong className="result-examination-name">
                            {
                              result.examinationName
                            }
                          </strong>

                          <span className="table-subtext">
                            {
                              result.examinationCode
                            }
                          </span>
                        </td>

                        <td>
                          <span className="result-score">
                            {formatNumber(
                              result.score
                            )}
                            {' / '}
                            {formatNumber(
                              result.maximumScore
                            )}
                          </span>
                        </td>

                        <td>
                          <strong className="result-percentage">
                            {formatPercentage(
                              result.percentageScore
                            )}
                          </strong>

                          <span className="table-subtext">
                            Pass mark:{' '}
                            {formatPercentage(
                              result.passMarkPercentage
                            )}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`result-outcome ${
                              result.hasPassed
                                ? 'passed'
                                : 'failed'
                            }`}
                          >
                            {result.hasPassed
                              ? 'Passed'
                              : 'Failed'}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`result-publication ${
                              result.isResultPublished
                                ? 'published'
                                : 'unpublished'
                            }`}
                          >
                            {result.isResultPublished
                              ? 'Published'
                              : 'Unpublished'}
                          </span>

                          {result.isResultPublished &&
                            result.resultPublishedAtUtc && (
                              <span className="table-subtext">
                                {formatDate(
                                  result.resultPublishedAtUtc
                                )}
                              </span>
                            )}
                        </td>

                        <td>
                          {formatDate(
                            result.submittedAtUtc
                          )}
                        </td>

                        <td>
                          <div className="result-actions">
                            <button
                              type="button"
                              className="result-action-button"
                              onClick={() =>
                                openDetails(
                                  result
                                )
                              }
                              disabled={
                                busy ||
                                downloading
                              }
                            >
                              View
                            </button>

                            <button
                              type="button"
                              className="result-action-button"
                              onClick={() =>
                                downloadResultPdf(
                                  result
                                )
                              }
                              disabled={
                                busy ||
                                downloading
                              }
                            >
                              {downloading
                                ? 'Downloading...'
                                : 'PDF'}
                            </button>

                            {canManagePublication &&
                              !result.isResultPublished && (
                                <button
                                  type="button"
                                  className="result-action-button publish"
                                  onClick={() =>
                                    changePublication(
                                      result,
                                      true
                                    )
                                  }
                                  disabled={
                                    busy ||
                                    downloading
                                  }
                                >
                                  {busy
                                    ? 'Working...'
                                    : 'Publish'}
                                </button>
                              )}

                            {canManagePublication &&
                              result.isResultPublished && (
                                <button
                                  type="button"
                                  className="result-action-button unpublish"
                                  onClick={() =>
                                    changePublication(
                                      result,
                                      false
                                    )
                                  }
                                  disabled={
                                    busy ||
                                    downloading
                                  }
                                >
                                  {busy
                                    ? 'Working...'
                                    : 'Unpublish'}
                                </button>
                              )}
                          </div>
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

      {/* =====================================================
          RESULT DETAILS MODAL
          ===================================================== */}

      {showDetailsModal && (
        <div className="modal-backdrop">
          <div className="modal-card result-details-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Result Details
                </span>

                <h2>
                  Examination Result
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeDetailsModal
                }
                disabled={
                  loadingDetails ||
                  Boolean(
                    downloadingSessionId
                  )
                }
              >
                ×
              </button>
            </div>

            {loadingDetails ? (
              <div className="empty-state">
                Loading result
                details...
              </div>
            ) : details ? (
              <>
                <div className="result-details-header">
                  <div className="result-candidate-summary">
                    <div className="result-large-avatar">
                      {getInitials(
                        details.candidateName
                      )}
                    </div>

                    <div>
                      <span>
                        Candidate
                      </span>

                      <strong>
                        {
                          details.candidateName
                        }
                      </strong>

                      <small>
                        {
                          details.examinationNumber
                        }
                      </small>
                    </div>
                  </div>

                  <div className="result-final-score">
                    <span>
                      Final Score
                    </span>

                    <strong>
                      {formatPercentage(
                        details.percentageScore
                      )}
                    </strong>

                    <small>
                      {formatNumber(
                        details.score
                      )}
                      {' / '}
                      {formatNumber(
                        details.maximumScore
                      )}
                    </small>
                  </div>
                </div>

                <div className="result-summary-grid">
                  <div>
                    <span>
                      Examination
                    </span>

                    <strong>
                      {
                        details.examinationName
                      }
                    </strong>

                    <small>
                      {
                        details.examinationCode
                      }
                    </small>
                  </div>

                  <div>
                    <span>
                      Pass Mark
                    </span>

                    <strong>
                      {formatPercentage(
                        details.passMarkPercentage
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Outcome
                    </span>

                    <strong
                      className={
                        details.hasPassed
                          ? 'result-text-pass'
                          : 'result-text-fail'
                      }
                    >
                      {details.hasPassed
                        ? 'Passed'
                        : 'Failed'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Publication
                    </span>

                    <strong>
                      {details.isResultPublished
                        ? 'Published'
                        : 'Unpublished'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Started
                    </span>

                    <strong>
                      {formatDate(
                        details.startedAtUtc
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Submitted
                    </span>

                    <strong>
                      {formatDate(
                        details.submittedAtUtc
                      )}
                    </strong>
                  </div>
                </div>

                <div className="result-question-section">
                  <div className="result-question-heading">
                    <div>
                      <span className="eyebrow">
                        Answer Review
                      </span>

                      <h3>
                        Question
                        breakdown
                      </h3>
                    </div>

                    <span className="result-question-count">
                      {details
                        .questions
                        ?.length ??
                        0}{' '}
                      questions
                    </span>
                  </div>

                  {!details.questions
                    ?.length ? (
                    <div className="empty-state">
                      No question
                      details are
                      available.
                    </div>
                  ) : (
                    <div className="result-question-list">
                      {details.questions.map(
                        (
                          question
                        ) => {
                          const answer =
                            question.candidateAnswer

                          const isCorrect =
                            Boolean(
                              answer?.isCorrect
                            )

                          return (
                            <article
                              className={`result-question-card ${
                                answer
                                  ? isCorrect
                                    ? 'correct'
                                    : 'incorrect'
                                  : 'unanswered'
                              }`}
                              key={
                                question.questionId
                              }
                            >
                              <div className="result-question-top">
                                <div className="result-question-number">
                                  {
                                    question.displayOrder
                                  }
                                </div>

                                <div className="result-question-content">
                                  <strong>
                                    {
                                      question.questionText
                                    }
                                  </strong>

                                  <span>
                                    Maximum
                                    mark:{' '}
                                    {formatNumber(
                                      question.maximumMark
                                    )}
                                  </span>
                                </div>

                                <span
                                  className={`result-answer-state ${
                                    answer
                                      ? isCorrect
                                        ? 'correct'
                                        : 'incorrect'
                                      : 'unanswered'
                                  }`}
                                >
                                  {!answer
                                    ? 'Not answered'
                                    : isCorrect
                                      ? 'Correct'
                                      : 'Incorrect'}
                                </span>
                              </div>

                              <div className="result-answer-grid">
                                <div>
                                  <span>
                                    Candidate
                                    Answer
                                  </span>

                                  <strong>
                                    {getAnswerText(
                                      question
                                    )}
                                  </strong>
                                </div>

                                <div>
                                  <span>
                                    Correct
                                    Answer
                                  </span>

                                  <strong>
                                    {getCorrectAnswerText(
                                      question
                                    )}
                                  </strong>
                                </div>

                                <div>
                                  <span>
                                    Awarded
                                    Mark
                                  </span>

                                  <strong>
                                    {formatNumber(
                                      answer?.awardedMark ??
                                        0
                                    )}
                                    {' / '}
                                    {formatNumber(
                                      question.maximumMark
                                    )}
                                  </strong>
                                </div>
                              </div>
                            </article>
                          )
                        }
                      )}
                    </div>
                  )}
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      closeDetailsModal
                    }
                    disabled={
                      downloadingSessionId ===
                      details.sessionId
                    }
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    className="primary-button compact"
                    onClick={
                      downloadDetailsPdf
                    }
                    disabled={
                      downloadingSessionId ===
                      details.sessionId
                    }
                  >
                    {downloadingSessionId ===
                    details.sessionId
                      ? 'Downloading...'
                      : 'Download PDF'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

export default Results