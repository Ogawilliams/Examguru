import { apiRequest } from '../components/apiRequest'
import { useEffect, useMemo, useState } from 'react'

function ExaminationPeriods({ token, user }) {
  const [periods, setPeriods] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)

  const [editing, setEditing] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)

  const currentYear = new Date().getFullYear()

  const [form, setForm] = useState({
    name: '',
    year: String(currentYear),
    startDate: '',
    endDate: '',
  })

  const roles = user?.roles || []
  const canManage =
    roles.includes('SuperAdministrator') ||
    roles.includes('CentreAdministrator')

  useEffect(() => {
    if (token) {
      loadPeriods()
    }
  }, [token])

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
    const text = await response.text()
    if (!text.trim()) return null
    try { return JSON.parse(text) } catch { return text }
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

  async function loadPeriods() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        '/api/examination-periods',
        {
          headers: getHeaders(),
        }
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (response.status === 403) {
        throw new Error(
          'You do not have permission to view examination periods.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to load examination periods.'
          )
        )
      }

      setPeriods(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function openCreateModal() {
    setError('')
    setMessage('')
    setEditing(null)
    setForm({
      name: '',
      year: String(currentYear),
      startDate: '',
      endDate: '',
    })
    setShowCreateModal(true)
  }

  function closeCreateModal() {
    if (!saving) {
      setShowCreateModal(false)
    }
  }

  function updateForm(event) {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function createPeriod(event) {
    event.preventDefault()

    setSaving(true)
    setError('')
    setMessage('')

    try {
      if (!form.name.trim()) {
        throw new Error(
          'Examination period name is required.'
        )
      }

      const year = Number(form.year)

      if (!Number.isInteger(year) || year < 2000 || year > 2200) {
        throw new Error(
          'Enter a valid examination year.'
        )
      }

      if (!form.startDate || !form.endDate) {
        throw new Error(
          'Start date and end date are required.'
        )
      }

      if (form.startDate > form.endDate) {
        throw new Error(
          'The start date cannot be after the end date.'
        )
      }

      const response = await fetch(
        editing ? `/api/examination-periods/${editing.id}` : '/api/examination-periods',
        {
          method: editing ? 'PUT' : 'POST',
          headers: getHeaders(true),
          body: JSON.stringify({
            name: form.name.trim(),
            year,
            startDate: form.startDate,
            endDate: form.endDate,
          }),
        }
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        throw new Error(
          'Your session has expired. Please sign in again.'
        )
      }

      if (response.status === 403) {
        throw new Error(
          'Only Super Administrators and Centre Administrators can create examination periods.'
        )
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to create examination period.'
          )
        )
      }

      setMessage(
        `Examination period "${data?.name || form.name.trim()}" ${editing ? 'updated' : 'created'} successfully.`
      )

      setShowCreateModal(false)
      await loadPeriods()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function editPeriod(period) {
    setEditing(period)
    setError('')
    setMessage('')
    setForm({ name: period.name, year: String(period.year), startDate: period.startDate?.slice(0,10) || '', endDate: period.endDate?.slice(0,10) || '' })
    setShowCreateModal(true)
  }

  async function changeStatus() {
    if (!pendingAction || saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      await apiRequest(token, '/api/examination-periods/' + pendingAction.period.id + '/' + pendingAction.action, { method: 'PATCH' })
      setMessage('Examination period ' + (pendingAction.action === 'activate' ? 'activated.' : 'closed.'))
      setPendingAction(null)
      await loadPeriods()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  const draftCount = useMemo(
    () => periods.filter((x) => x.status === 'Draft').length,
    [periods]
  )

  const yearCount = useMemo(
    () => new Set(periods.map((x) => x.year)).size,
    [periods]
  )

  const latestYear = useMemo(() => {
    if (periods.length === 0) {
      return '—'
    }

    return Math.max(...periods.map((x) => Number(x.year) || 0))
  }, [periods])

  function formatDate(value) {
    if (!value) {
      return '—'
    }

    const parts = String(value).split('-')

    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`
    }

    return value
  }

  return (
    <div className="examinations-page">
      <section className="admin-hero examinations-hero">
        <div>
          <span className="eyebrow">
            Shared Examination Setup
          </span>

          <h1>
            Examination Periods
          </h1>

          <p>
            Create the periods used by both CBT and CAOSCE examinations.
          </p>
        </div>

        <div className="examination-header-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={loadPeriods}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>

          {canManage && (
            <button
              className="primary-button compact"
              type="button"
              onClick={openCreateModal}
            >
              + New Examination Period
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
          <span>Total Periods</span>
          <strong>{periods.length}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Draft</span>
          <strong>{draftCount}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Years Covered</span>
          <strong>{yearCount}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Latest Year</span>
          <strong>{latestYear}</strong>
        </div>
      </section>

      <section className="admin-section-card">
        <div className="admin-section-heading">
          <div>
            <span className="eyebrow">
              Examination Calendar
            </span>

            <h2>
              All examination periods
            </h2>

            <p className="section-description">
              A period created here becomes available in both the CBT and CAOSCE examination creation forms.
            </p>
          </div>
        </div>

        {loading && periods.length === 0 && (
          <div className="empty-state">
            Loading examination periods...
          </div>
        )}

        {!loading && periods.length === 0 && (
          <div className="empty-state">
            <h3>No examination periods</h3>
            <p>
              Create the first period before creating CBT or CAOSCE examinations.
            </p>
          </div>
        )}

        {periods.length > 0 && (
          <div className="session-table-wrap">
            <table className="session-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Year</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {periods.map((period) => (
                  <tr key={period.id}>
                    <td>
                      <strong>{period.name}</strong>
                    </td>

                    <td>{period.year}</td>
                    <td>{formatDate(period.startDate)}</td>
                    <td>{formatDate(period.endDate)}</td>

                    <td>
                      <span
                        className={`exam-status exam-status-${String(
                          period.status || 'Draft'
                        ).toLowerCase()}`}
                      >
                        {period.status || 'Draft'}
                      </span>
                    </td>
                    {canManage && <td><div className="live-actions">
                      <button type="button" className="secondary-button" disabled={saving} onClick={() => editPeriod(period)}>Edit</button>
                      {period.status !== 'Active' && <button type="button" className="secondary-button" disabled={saving} onClick={() => setPendingAction({period, action:'activate'})}>Activate</button>}
                      {period.status === 'Active' && <button type="button" className="secondary-button" disabled={saving} onClick={() => setPendingAction({period, action:'close'})}>Close period</button>}
                    </div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingAction && <section className="admin-section-card" role="alertdialog" aria-label="Confirm period status change" style={{padding:24}}>
        <h2>{pendingAction.action === 'activate' ? 'Activate' : 'Close'} {pendingAction.period.name}?</h2>
        <p>{pendingAction.action === 'activate' ? 'Only one period can be active. Activating this period closes any other active period.' : 'This period will be marked Closed.'}</p>
        <button className="primary-button" disabled={saving} onClick={changeStatus}>{saving ? 'Saving…' : 'Confirm'}</button>{' '}
        <button className="secondary-button" disabled={saving} onClick={() => setPendingAction(null)}>Cancel</button>
      </section>}
      {showCreateModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal()
            }
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-examination-period-title"
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Shared Examination Setup
                </span>

                <h2 id="new-examination-period-title">
                  {editing ? 'Edit Examination Period' : 'New Examination Period'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeCreateModal}
                disabled={saving}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={createPeriod}>
              <div className="exam-form-grid">
                <div className="exam-form-full">
                  <label htmlFor="period-name">
                    Period Name *
                  </label>

                  <input
                    id="period-name"
                    name="name"
                    value={form.name}
                    onChange={updateForm}
                    placeholder="e.g. First Semester 2026"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="period-year">
                    Year *
                  </label>

                  <input
                    id="period-year"
                    name="year"
                    type="number"
                    min="2000"
                    max="2200"
                    value={form.year}
                    onChange={updateForm}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="period-start-date">
                    Start Date *
                  </label>

                  <input
                    id="period-start-date"
                    name="startDate"
                    type="date"
                    value={form.startDate}
                    onChange={updateForm}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="period-end-date">
                    End Date *
                  </label>

                  <input
                    id="period-end-date"
                    name="endDate"
                    type="date"
                    value={form.endDate}
                    onChange={updateForm}
                    required
                  />
                </div>
              </div>

              {error && <div className="alert error" role="alert">{error}</div>}
              <div className="candidate-password-note">
                {editing ? 'Editing details preserves the current status.' : 'New periods start as Draft. Use Activate in the list when ready.'}
              </div>

              <div className="modal-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={closeCreateModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Period'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ExaminationPeriods
