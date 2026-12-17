import ExamPauseButton from '../ExamPauseButton'
import CaosceBulkImport from '../components/CaosceBulkImport'
import BulkStationQuestions from '../components/BulkStationQuestions'
import { useEffect, useMemo, useState } from 'react'

function CaosceExaminations({ token, user }) {
    const [examinations, setExaminations] = useState([])
    const [periods, setPeriods] = useState([])
    const [programmes, setProgrammes] = useState([])

    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)

    const [changingStatusId, setChangingStatusId] =
        useState(null)

    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    const [showCreateModal, setShowCreateModal] =
        useState(false)

    const [selectedExamination, setSelectedExamination] =
        useState(null)

    const [form, setForm] =
        useState(createEmptyForm())

    // =========================================================
    // CANDIDATE ALLOCATION
    // =========================================================

    const [showAllocationModal, setShowAllocationModal] =
        useState(false)

    const [allocationExamination, setAllocationExamination] =
        useState(null)

    const [allocations, setAllocations] =
        useState([])

    const [eligibleCandidates, setEligibleCandidates] =
        useState([])

    const [selectedCandidateIds, setSelectedCandidateIds] =
        useState([])

    const [candidateSearch, setCandidateSearch] =
        useState('')

    const [loadingAllocations, setLoadingAllocations] =
        useState(false)

    const [allocatingCandidates, setAllocatingCandidates] =
        useState(false)

    const [removingAllocationId, setRemovingAllocationId] =
        useState(null)

    const [resettingAllocationId, setResettingAllocationId] =
        useState(null)

    const [resettingAllCandidates, setResettingAllCandidates] =
        useState(false)


    // =========================================================
    // STATIONS
    // =========================================================

    const [stations, setStations] =
        useState([])

    const [loadingStations, setLoadingStations] =
        useState(false)

    const [showStationModal, setShowStationModal] =
        useState(false)

    const [editingStation, setEditingStation] =
        useState(null)

    const [savingStation, setSavingStation] =
        useState(false)

    const [deletingStationId, setDeletingStationId] =
        useState(null)

    const [stationForm, setStationForm] =
        useState(createEmptyStationForm())

    // =========================================================
    // STATION CONTENT
    // =========================================================

    const [selectedStation, setSelectedStation] =
        useState(null)

    const [stationDetail, setStationDetail] =
        useState(null)

    const [loadingStationDetail, setLoadingStationDetail] =
        useState(false)

    const [showStationContentModal, setShowStationContentModal] =
        useState(false)

    // =========================================================
    // QUESTION STATION
    // =========================================================

    const [questionBank, setQuestionBank] =
        useState([])

    const [loadingQuestionBank, setLoadingQuestionBank] =
        useState(false)

    const [questionSearch, setQuestionSearch] =
        useState('')

    const [selectedQuestionId, setSelectedQuestionId] =
        useState('')

    const [addingQuestion, setAddingQuestion] =
        useState(false)

    const [removingQuestionId, setRemovingQuestionId] =
        useState(null)

    // =========================================================
    // PROCEDURE CHECKLIST
    // =========================================================

    const [checklistForm, setChecklistForm] =
        useState(createEmptyChecklistForm())

    const [editingChecklistItem, setEditingChecklistItem] =
        useState(null)

    const [savingChecklist, setSavingChecklist] =
        useState(false)

    const [deletingChecklistId, setDeletingChecklistId] =
        useState(null)

    // =========================================================
    // EXAMINERS
    // =========================================================

    const [examinerAssignments, setExaminerAssignments] =
        useState([])

    const [availableExaminers, setAvailableExaminers] =
        useState([])

    const [loadingExaminers, setLoadingExaminers] =
        useState(false)

    const [selectedExaminerId, setSelectedExaminerId] =
        useState('')

    const [assigningExaminer, setAssigningExaminer] =
        useState(false)

    const [changingExaminerAssignmentId, setChangingExaminerAssignmentId] =
        useState(null)

    const [deletingExaminerAssignmentId, setDeletingExaminerAssignmentId] =
        useState(null)

    const roles =
        user?.roles || []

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
    // EMPTY FORMS
    // =========================================================

    function createEmptyForm() {
        return {
            examinationPeriodId: '',
            programmeId: '',
            name: '',
            code: '',
            passMarkPercentage: '50',
            examinationDate: '',
            venue: '',
            instructions: '',
        }
    }

    function createEmptyStationForm(
        stationNumber = ''
    ) {
        return {
            stationNumber,
            stationCode: '',
            name: '',
            stationType: '',
            durationMinutes: '10',
            candidateInstructions: '',
            examinerInstructions: '',
            isActive: true,
        }
    }

    function createEmptyChecklistForm() {
        return {
            displayOrder: '',
            criterion: '',
            description: '',
            maximumMark: '',
            isCritical: false,
            isActive: true,
        }
    }

    // =========================================================
    // FORM UPDATES
    // =========================================================

    function updateForm(event) {
        const {
            name,
            value,
        } = event.target

        setForm((current) => ({
            ...current,
            [name]: value,
        }))
    }

    function updateStationForm(event) {
        const {
            name,
            value,
            type,
            checked,
        } = event.target

        setStationForm(
            (current) => ({
                ...current,

                [name]:
                    type === 'checkbox'
                        ? checked
                        : value,
            })
        )
    }

    function updateChecklistForm(event) {
        const {
            name,
            value,
            type,
            checked,
        } = event.target

        setChecklistForm(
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
    // API HELPERS
    // =========================================================

    function getHeaders(
        includeJson = false
    ) {
        const headers = {
            Authorization:
                `Bearer ${token}`,
        }

        if (includeJson) {
            headers['Content-Type'] =
                'application/json'
        }

        return headers
    }

    async function readResponse(response) {
        // Read once so empty or malformed JSON does not hide the HTTP error.
        const text = await response.text()
        if (!text.trim()) return null

        // Also accepts problem+json and JSON sent with a missing/wrong content type.
        try {
            return JSON.parse(text)
        } catch {
            return text
        }
    }

    function getErrorMessage(data, fallback) {
        const seen = new Set()
        function extract(value, depth = 0) {
            if (typeof value === 'string') return value.trim()
            if (!value || typeof value !== 'object' || depth > 8 || seen.has(value)) {
                return ''
            }
            seen.add(value)
            if (Array.isArray(value)) {
                return [...new Set(value.map(item => extract(item, depth + 1)).filter(Boolean))].join('; ')
            }

            const fields = Object.fromEntries(
                Object.entries(value).map(([key, item]) => [key.toLowerCase(), item])
            )
            // Native Error.message is non-enumerable.
            if (typeof value.message === 'string') fields.message = value.message
            const messages = ['detail', 'message', 'error', 'exceptionmessage']
                .map(key => extract(fields[key], depth + 1)).filter(Boolean)
            const errors = fields.errors
            if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
                for (const [field, items] of Object.entries(errors)) {
                    const message = extract(items, depth + 1)
                    if (message) messages.push(field ? field + ': ' + message : message)
                }
            } else {
                const message = extract(errors, depth + 1)
                if (message) messages.push(message)
            }
            return [...new Set(messages)].join('; ') || extract(fields.title, depth + 1)
        }
        return extract(data) || fallback
    }

    async function ensureApiSuccess(
        response,
        data,
        fallback
    ) {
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
                'You do not have permission to perform this action.'
            )
        }

        if (response.status >= 500) {
            throw new Error(`HTTP ${response.status}: The server could not complete the request. Check the API terminal for details.`)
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
    // LOAD PAGE
    // =========================================================

    async function loadPage() {
        setLoading(true)
        setError('')

        try {
            const [
                examinationResponse,
                periodResponse,
                programmeResponse,
            ] =
                await Promise.all([
                    fetch(
                        '/api/caosce-examinations',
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
                        '/api/programmes',
                        {
                            headers:
                                getHeaders(),
                        }
                    ),
                ])

            if (
                examinationResponse.status === 401 ||
                periodResponse.status === 401 ||
                programmeResponse.status === 401
            ) {
                throw new Error(
                    'Your session has expired. Please sign in again.'
                )
            }

            const examinationData =
                await readResponse(
                    examinationResponse
                )

            const periodData =
                await readResponse(
                    periodResponse
                )

            const programmeData =
                await readResponse(
                    programmeResponse
                )

            if (
                !examinationResponse.ok
            ) {
                throw new Error(
                    getErrorMessage(
                        examinationData,
                        'Unable to load CAOSCE examinations.'
                    )
                )
            }

            if (
                !periodResponse.ok
            ) {
                throw new Error(
                    getErrorMessage(
                        periodData,
                        'Unable to load examination periods.'
                    )
                )
            }

            if (
                !programmeResponse.ok
            ) {
                throw new Error(
                    getErrorMessage(
                        programmeData,
                        'Unable to load programmes.'
                    )
                )
            }

            const rows = Array.isArray(examinationData) ? examinationData : []
            // The list endpoint supplies totals; details supply the station types.
            // A failed detail request must not hide the examination catalogue.
            const catalogue = await Promise.all(rows.map(async (examination) => {
                const normalized = {
                    ...examination,
                    status: examination.status === 'Completed' ? 'Closed' : examination.status,
                    activeStations: examination.activeStationCount ?? examination.activeStations ?? null,
                    questionStations: examination.questionStations ?? null,
                    procedureStations: examination.procedureStations ?? null,
                }
                try {
                    const response = await fetch('/api/caosce-examinations/' + examination.id, {
                        headers: getHeaders(),
                    })
                    const detail = await readResponse(response)
                    if (response.ok && Array.isArray(detail?.stations)) {
                        const active = detail.stations.filter(station => station.isActive !== false)
                        normalized.activeStations = active.length
                        normalized.questionStations = active.filter(station =>
                            String(station.stationType).toLowerCase() === 'question').length
                        normalized.procedureStations = active.filter(station =>
                            String(station.stationType).toLowerCase() === 'procedure').length
                    }
                } catch {
                    // Retain known totals; unavailable type counts display as a dash.
                }
                return normalized
            }))
            setExaminations(catalogue)

            setPeriods(
                Array.isArray(
                    periodData
                )
                    ? periodData
                    : []
            )

            setProgrammes(
                Array.isArray(
                    programmeData
                )
                    ? programmeData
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
    // ACTIVE PROGRAMMES
    // =========================================================

    const activeProgrammes =
        useMemo(
            () =>
                programmes.filter(
                    (programme) =>
                        programme.isActive !==
                        false
                ),
            [programmes]
        )

    // =========================================================
    // CREATE CAOSCE
    // =========================================================

    function openCreateModal() {
        setError('')
        setMessage('')

        setForm(
            createEmptyForm()
        )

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

        setForm(
            createEmptyForm()
        )
    }

    function validateForm() {
        if (
            !form.examinationPeriodId
        ) {
            return 'Select an examination period.'
        }

        if (
            !form.programmeId
        ) {
            return 'Select a programme.'
        }

        if (
            !form.name.trim()
        ) {
            return 'CAOSCE examination name is required.'
        }

        if (
            !form.code.trim()
        ) {
            return 'CAOSCE examination code is required.'
        }

        const passMark =
            Number(
                form.passMarkPercentage
            )

        if (
            Number.isNaN(
                passMark
            ) ||
            passMark < 0 ||
            passMark > 100
        ) {
            return 'Pass mark must be between 0 and 100.'
        }

        return null
    }

    async function createExamination(
        event
    ) {
        event.preventDefault()

        const validationError =
            validateForm()

        if (validationError) {
            setError(
                validationError
            )

            return
        }

        setSaving(true)
        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    '/api/caosce-examinations',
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

                                programmeId:
                                    form.programmeId,

                                name:
                                    form.name
                                        .trim(),

                                code:
                                    form.code
                                        .trim(),

                                passMarkPercentage:
                                    Number(
                                        form.passMarkPercentage
                                    ),

                                examinationDate:
                                    form.examinationDate ||
                                    null,

                                venue:
                                    form.venue
                                        .trim() ||
                                    null,

                                instructions:
                                    form.instructions
                                        .trim() ||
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
                'Unable to create CAOSCE examination.'
            )

            setShowCreateModal(
                false
            )

            setForm(
                createEmptyForm()
            )

            setMessage(
                'CAOSCE examination created successfully. Configure its six stations before activation.'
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
    // STATUS
    // =========================================================

    async function changeStatus(
        examination,
        status
    ) {
        let endpoint
        let actionLabel

        switch (status) {
            case 'Active':
                endpoint =
                    `/api/caosce-examinations/${examination.id}/activate`

                actionLabel =
                    'activate'

                break

            case 'Closed':
                endpoint =
                    `/api/caosce-examinations/${examination.id}/complete`

                actionLabel =
                    'close'

                break

            default:
                setError(
                    `Unsupported CAOSCE status change: ${status}.`
                )

                return
        }

        const confirmed =
            window.confirm(
                `Are you sure you want to ${actionLabel} "${examination.name}"?`
            )

        if (!confirmed) {
            return
        }

        setChangingStatusId(
            examination.id
        )

        setError('')
        setMessage('')

        let response
        let data
        let responseRead = false

        try {
            response =
                await fetch(
                    endpoint,
                    {
                        method:
                            'POST',

                        headers:
                            getHeaders(),
                    }
                )

            data = await readResponse(response)
            responseRead = true

            // Do not log request headers: they contain the bearer token.
            console.debug('CAOSCE status response:', {
                action: actionLabel,
                status: response.status,
                statusText: response.statusText,
                ok: response.ok,
                data,
            })

            await ensureApiSuccess(
                response,
                data,
                `Unable to ${actionLabel} CAOSCE examination.`
            )

            setMessage(
                data?.message ||
                data?.Message ||
                `${examination.name} changed to ${status}.`
            )

            await loadPage()
        } catch (err) {
            const fallback = getErrorMessage(err,
                'Unable to ' + actionLabel + ' CAOSCE examination.')
            let detail
            if (response) {
                detail = responseRead
                    ? getErrorMessage(data, fallback + ' The server returned no error details.')
                    : 'Could not read the server response. ' + fallback
                if (response.status === 401) {
                    detail = 'Your session has expired. Please sign in again. ' + detail
                } else if (response.status === 403) {
                    detail = 'You do not have permission to perform this action. ' + detail
                }
                detail = 'HTTP ' + response.status +
                    (response.statusText ? ' ' + response.statusText : '') + ': ' + detail
            } else {
                detail = 'No HTTP response was received. ' + fallback
            }
            console.error('CAOSCE status request failed:', {
                action: actionLabel,
                status: response?.status,
                statusText: response?.statusText,
                responseRead,
                data,
                message: detail,
            })
            // React renders this as text; never inject the backend body as HTML.
            setError(detail)
        } finally {
            setChangingStatusId(
                null
            )
        }
    }

    // =========================================================
    // LOAD STATIONS
    // =========================================================

    async function openStations(
        examination
    ) {
        setSelectedExamination(
            examination
        )

        setStations([])

        setError('')
        setMessage('')

        await loadStations(
            examination.id
        )
    }

    async function loadStations(
        examinationId
    ) {
        if (!examinationId) {
            return
        }

        setLoadingStations(
            true
        )

        try {
            const response =
                await fetch(
                    `/api/caosce-stations?examinationId=${encodeURIComponent(
                        examinationId
                    )}`,
                    {
                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to load CAOSCE stations.'
            )

            setStations(
                Array.isArray(data)
                    ? data
                    : []
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoadingStations(
                false
            )
        }
    }

    function closeStations() {
        if (
            savingStation ||
            deletingStationId
        ) {
            return
        }

        closeStationContent()

        setSelectedExamination(
            null
        )

        setStations([])

        setShowStationModal(
            false
        )

        setEditingStation(
            null
        )

        setStationForm(
            createEmptyStationForm()
        )
    }

    // =========================================================
    // CREATE / EDIT STATION
    // =========================================================

    function openCreateStation(
        stationNumber
    ) {
        if (
            selectedExamination?.status !==
            'Draft'
        ) {
            setError(
                'Stations can only be configured while the CAOSCE examination is Draft.'
            )

            return
        }

        const existing =
            stations.find(
                (station) =>
                    Number(
                        station.stationNumber
                    ) ===
                    Number(
                        stationNumber
                    )
            )

        if (existing) {
            openEditStation(
                existing
            )

            return
        }

        setEditingStation(
            null
        )

        setStationForm(
            createEmptyStationForm(
                stationNumber
            )
        )

        setError('')

        setShowStationModal(
            true
        )
    }

    function openEditStation(
        station
    ) {
        if (
            selectedExamination?.status !==
            'Draft'
        ) {
            setError(
                'Stations can only be changed while the CAOSCE examination is Draft.'
            )

            return
        }

        setEditingStation(
            station
        )

        setStationForm({
            stationNumber:
                String(
                    station.stationNumber
                ),

            stationCode:
                station.stationCode ||
                '',

            name:
                station.name ||
                '',

            stationType:
                station.stationType ||
                '',

            durationMinutes:
                String(
                    station.durationMinutes ??
                    10
                ),

            candidateInstructions:
                station.candidateInstructions ||
                '',

            examinerInstructions:
                station.examinerInstructions ||
                '',

            isActive:
                station.isActive !== false,
        })

        setError('')

        setShowStationModal(
            true
        )
    }

    function closeStationModal() {
        if (savingStation) {
            return
        }

        setShowStationModal(
            false
        )

        setEditingStation(
            null
        )

        setStationForm(
            createEmptyStationForm()
        )
    }

    function validateStationForm() {
        const stationNumber =
            Number(
                stationForm.stationNumber
            )

        if (
            !Number.isInteger(
                stationNumber
            ) ||
            stationNumber < 1 ||
            stationNumber > 6
        ) {
            return 'Station number must be between 1 and 6.'
        }

        if (
            !stationForm.stationCode
                .trim()
        ) {
            return 'Station code is required.'
        }

        if (
            !stationForm.name.trim()
        ) {
            return 'Station name is required.'
        }

        if (
            ![
                'Question',
                'Procedure',
            ].includes(
                stationForm.stationType
            )
        ) {
            return 'Select either Question or Procedure as the station type.'
        }

        const duration =
            Number(
                stationForm.durationMinutes
            )

        if (
            !Number.isInteger(
                duration
            ) ||
            duration <= 0
        ) {
            return 'Station duration must be greater than zero.'
        }

        if (
            duration > 240
        ) {
            return 'Station duration cannot exceed 240 minutes.'
        }

        return null
    }

    async function saveStation(
        event
    ) {
        event.preventDefault()

        if (
            !selectedExamination?.id
        ) {
            return
        }

        const validationError =
            validateStationForm()

        if (validationError) {
            setError(
                validationError
            )

            return
        }

        setSavingStation(
            true
        )

        setError('')
        setMessage('')

        try {
            const editing =
                Boolean(
                    editingStation?.id
                )

            const url =
                editing
                    ? `/api/caosce-stations/${editingStation.id}`
                    : '/api/caosce-stations'

            const method =
                editing
                    ? 'PUT'
                    : 'POST'

            const body = {
                stationNumber:
                    Number(
                        stationForm.stationNumber
                    ),

                stationCode:
                    stationForm.stationCode
                        .trim(),

                name:
                    stationForm.name
                        .trim(),

                stationType:
                    stationForm.stationType,

                durationMinutes:
                    Number(
                        stationForm.durationMinutes
                    ),

                candidateInstructions:
                    stationForm
                        .candidateInstructions
                        .trim() ||
                    null,

                examinerInstructions:
                    stationForm
                        .examinerInstructions
                        .trim() ||
                    null,
            }

            if (editing) {
                body.isActive =
                    stationForm.isActive
            } else {
                body.caosceExaminationId =
                    selectedExamination.id
            }

            const response =
                await fetch(
                    url,
                    {
                        method,

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify(
                                body
                            ),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                editing
                    ? 'Unable to update CAOSCE station.'
                    : 'Unable to create CAOSCE station.'
            )

            setShowStationModal(
                false
            )

            setEditingStation(
                null
            )

            setStationForm(
                createEmptyStationForm()
            )

            setMessage(
                editing
                    ? 'CAOSCE station updated successfully.'
                    : 'CAOSCE station created successfully.'
            )

            await loadStations(
                selectedExamination.id
            )

            await loadPage()
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setSavingStation(
                false
            )
        }
    }

    async function deleteStation(
        station
    ) {
        if (
            selectedExamination?.status !==
            'Draft'
        ) {
            setError(
                'Only stations belonging to a Draft CAOSCE examination can be deleted.'
            )

            return
        }

        const confirmed =
            window.confirm(
                `Delete Station ${station.stationNumber}: "${station.name}"?`
            )

        if (!confirmed) {
            return
        }

        setDeletingStationId(
            station.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-stations/${station.id}`,
                    {
                        method:
                            'DELETE',

                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to delete CAOSCE station.'
            )

            setMessage(
                `Station ${station.stationNumber} deleted successfully.`
            )

            await loadStations(
                selectedExamination.id
            )

            await loadPage()
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setDeletingStationId(
                null
            )
        }
    }

    // =========================================================
    // OPEN STATION CONTENT
    // =========================================================

    async function openStationContent(
        station
    ) {
        setSelectedStation(
            station
        )

        setStationDetail(
            null
        )

        setQuestionSearch('')
        setSelectedQuestionId('')

        setEditingChecklistItem(
            null
        )

        setChecklistForm(
            createEmptyChecklistForm()
        )

        setExaminerAssignments([])
        setAvailableExaminers([])
        setSelectedExaminerId('')

        setShowStationContentModal(
            true
        )

        setError('')
        setMessage('')

        await loadStationDetail(
            station.id
        )

        if (
            String(
                station.stationType
            ).toLowerCase() ===
            'question'
        ) {
            await loadQuestionBank()
        }

        if (
            String(
                station.stationType
            ).toLowerCase() ===
            'procedure'
        ) {
            await loadExaminers(
                station.id
            )
        }
    }

    function closeStationContent() {
        if (
            addingQuestion ||
            savingChecklist ||
            assigningExaminer
        ) {
            return
        }

        setShowStationContentModal(
            false
        )

        setSelectedStation(
            null
        )

        setStationDetail(
            null
        )

        setQuestionBank([])
        setQuestionSearch('')
        setSelectedQuestionId('')

        setEditingChecklistItem(
            null
        )

        setChecklistForm(
            createEmptyChecklistForm()
        )

        setExaminerAssignments([])
        setAvailableExaminers([])
        setSelectedExaminerId('')
    }

    async function loadStationDetail(
        stationId
    ) {
        if (!stationId) {
            return
        }

        setLoadingStationDetail(
            true
        )

        try {
            const response =
                await fetch(
                    `/api/caosce-stations/${stationId}`,
                    {
                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to load CAOSCE station configuration.'
            )

            setStationDetail(
                data
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoadingStationDetail(
                false
            )
        }
    }

    async function refreshStationWorkspace(
        stationId
    ) {
        await loadStationDetail(
            stationId
        )

        if (
            selectedExamination?.id
        ) {
            await loadStations(
                selectedExamination.id
            )
        }

        await loadPage()
    }

    // =========================================================
    // QUESTION BANK
    // =========================================================

    async function loadQuestionBank() {
        setLoadingQuestionBank(
            true
        )

        try {
            const response =
                await fetch(
                    '/api/caosce-questions',
                    {
                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to load question bank.'
            )

            setQuestionBank(
                Array.isArray(data)
                    ? data
                    : []
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoadingQuestionBank(
                false
            )
        }
    }

    const attachedQuestionIds =
        useMemo(
            () =>
                new Set(
                    (
                        stationDetail?.questions ||
                        []
                    ).map(
                        (item) =>
                            item.caosceQuestionId
                    )
                ),
            [stationDetail]
        )

    const eligibleQuestions =
        useMemo(
            () => {
                const search =
                    questionSearch
                        .trim()
                        .toLowerCase()

                return questionBank.filter(
                    (question) => {
                        if (
                            question.isActive ===
                            false
                        ) {
                            return false
                        }

                        if (
                            String(
                                question.status ||
                                ''
                            ).toLowerCase() !==
                            'approved'
                        ) {
                            return false
                        }

                        if (
                            String(
                                question.questionType ||
                                ''
                            ).toLowerCase() !==
                            'singlechoice'
                        ) {
                            return false
                        }

                        if (
                            attachedQuestionIds.has(
                                question.id
                            )
                        ) {
                            return false
                        }

                        const questionProgrammeId =
                            question.programmeId ||
                            null

                        if (
                            questionProgrammeId &&
                            selectedExamination?.programmeId &&
                            String(
                                questionProgrammeId
                            ) !==
                            String(
                                selectedExamination.programmeId
                            )
                        ) {
                            return false
                        }

                        if (!search) {
                            return true
                        }

                        const searchable = [
                            question.questionText,
                            question.programmeName,
                            question.programmeCode,
                            question.difficultyLevel,
                            question.code,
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
                questionBank,
                questionSearch,
                attachedQuestionIds,
                selectedExamination,
            ]
        )

    function getNextQuestionDisplayOrder() {
        const questions =
            stationDetail?.questions ||
            []

        if (
            questions.length === 0
        ) {
            return 1
        }

        return (
            Math.max(
                ...questions.map(
                    (item) =>
                        Number(
                            item.displayOrder
                        ) || 0
                )
            ) + 1
        )
    }

    async function addQuestionToStation(
        event
    ) {
        event.preventDefault()

        if (
            !stationDetail?.id ||
            !selectedQuestionId
        ) {
            setError(
                'Select a question to add.'
            )

            return
        }

        if (
            selectedExamination?.status !==
            'Draft'
        ) {
            setError(
                'Questions can only be changed while the CAOSCE examination is Draft.'
            )

            return
        }

        setAddingQuestion(
            true
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-stations/${stationDetail.id}/questions`,
                    {
                        method:
                            'POST',

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify({
                                caosceQuestionId:
                                    selectedQuestionId,

                                displayOrder:
                                    getNextQuestionDisplayOrder(),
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
                'Unable to add question to CAOSCE station.'
            )

            setSelectedQuestionId(
                ''
            )

            setMessage(
                'Question added successfully. Station maximum score recalculated automatically.'
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setAddingQuestion(
                false
            )
        }
    }

    async function removeQuestionFromStation(
        stationQuestion
    ) {
        if (
            !stationDetail?.id
        ) {
            return
        }

        const confirmed =
            window.confirm(
                'Remove this question from the station?'
            )

        if (!confirmed) {
            return
        }

        setRemovingQuestionId(
            stationQuestion.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-stations/${stationDetail.id}/questions/${stationQuestion.id}`,
                    {
                        method:
                            'DELETE',

                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to remove question from station.'
            )

            setMessage(
                'Question removed successfully. Station maximum score recalculated automatically.'
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setRemovingQuestionId(
                null
            )
        }
    }

    // =========================================================
    // CHECKLIST
    // =========================================================

    function getNextChecklistDisplayOrder() {
        const items =
            stationDetail?.checklistItems ||
            []

        if (
            items.length === 0
        ) {
            return 1
        }

        return (
            Math.max(
                ...items.map(
                    (item) =>
                        Number(
                            item.displayOrder
                        ) || 0
                )
            ) + 1
        )
    }

    function startCreateChecklistItem() {
        setEditingChecklistItem(
            null
        )

        setChecklistForm({
            ...createEmptyChecklistForm(),

            displayOrder:
                String(
                    getNextChecklistDisplayOrder()
                ),
        })
    }

    function startEditChecklistItem(
        item
    ) {
        setEditingChecklistItem(
            item
        )

        setChecklistForm({
            displayOrder:
                String(
                    item.displayOrder
                ),

            criterion:
                item.criterion ||
                '',

            description:
                item.description ||
                '',

            maximumMark:
                String(
                    item.maximumMark ??
                    ''
                ),

            isCritical:
                item.isCritical ===
                true,

            isActive:
                item.isActive !==
                false,
        })
    }

    function cancelChecklistEdit() {
        setEditingChecklistItem(
            null
        )

        setChecklistForm(
            createEmptyChecklistForm()
        )
    }

    async function saveChecklistItem(
        event
    ) {
        event.preventDefault()

        if (
            !stationDetail?.id
        ) {
            return
        }

        if (
            selectedExamination?.status !==
            'Draft'
        ) {
            setError(
                'Checklist items can only be changed while the CAOSCE examination is Draft.'
            )

            return
        }

        const displayOrder =
            Number(
                checklistForm.displayOrder
            )

        const maximumMark =
            Number(
                checklistForm.maximumMark
            )

        if (
            !Number.isInteger(
                displayOrder
            ) ||
            displayOrder <= 0
        ) {
            setError(
                'Checklist display order must be greater than zero.'
            )

            return
        }

        if (
            !checklistForm.criterion
                .trim()
        ) {
            setError(
                'Checklist criterion is required.'
            )

            return
        }

        if (
            Number.isNaN(
                maximumMark
            ) ||
            maximumMark <= 0
        ) {
            setError(
                'Checklist maximum mark must be greater than zero.'
            )

            return
        }

        setSavingChecklist(
            true
        )

        setError('')
        setMessage('')

        try {
            const editing =
                Boolean(
                    editingChecklistItem?.id
                )

            const url =
                editing
                    ? `/api/caosce-stations/${stationDetail.id}/checklist-items/${editingChecklistItem.id}`
                    : `/api/caosce-stations/${stationDetail.id}/checklist-items`

            const response =
                await fetch(
                    url,
                    {
                        method:
                            editing
                                ? 'PUT'
                                : 'POST',

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify({
                                displayOrder,

                                criterion:
                                    checklistForm.criterion
                                        .trim(),

                                description:
                                    checklistForm.description
                                        .trim() ||
                                    null,

                                maximumMark,

                                isCritical:
                                    checklistForm.isCritical,

                                ...(editing
                                    ? {
                                        isActive:
                                            checklistForm.isActive,
                                    }
                                    : {}),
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
                editing
                    ? 'Unable to update checklist item.'
                    : 'Unable to create checklist item.'
            )

            setEditingChecklistItem(
                null
            )

            setChecklistForm(
                createEmptyChecklistForm()
            )

            setMessage(
                editing
                    ? 'Checklist item updated. Procedure maximum score recalculated automatically.'
                    : 'Checklist item created. Procedure maximum score recalculated automatically.'
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setSavingChecklist(
                false
            )
        }
    }

    async function deleteChecklistItem(
        item
    ) {
        if (
            !stationDetail?.id
        ) {
            return
        }

        const confirmed =
            window.confirm(
                `Delete checklist item "${item.criterion}"?`
            )

        if (!confirmed) {
            return
        }

        setDeletingChecklistId(
            item.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-stations/${stationDetail.id}/checklist-items/${item.id}`,
                    {
                        method:
                            'DELETE',

                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to delete checklist item.'
            )

            setMessage(
                'Checklist item deleted. Procedure maximum score recalculated automatically.'
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setDeletingChecklistId(
                null
            )
        }
    }

    // =========================================================
    // EXAMINERS
    // =========================================================

    async function loadExaminers(
        stationId
    ) {
        if (!stationId) {
            return
        }

        setLoadingExaminers(
            true
        )

        try {
            const [
                assignmentsResponse,
                availableResponse,
            ] =
                await Promise.all([
                    fetch(
                        `/api/caosce-examiner-assignments?stationId=${encodeURIComponent(
                            stationId
                        )}`,
                        {
                            headers:
                                getHeaders(),
                        }
                    ),

                    fetch(
                        `/api/caosce-examiner-assignments/available/${stationId}`,
                        {
                            headers:
                                getHeaders(),
                        }
                    ),
                ])

            const assignmentsData =
                await readResponse(
                    assignmentsResponse
                )

            const availableData =
                await readResponse(
                    availableResponse
                )

            await ensureApiSuccess(
                assignmentsResponse,
                assignmentsData,
                'Unable to load examiner assignments.'
            )

            await ensureApiSuccess(
                availableResponse,
                availableData,
                'Unable to load available examiners.'
            )

            setExaminerAssignments(
                Array.isArray(
                    assignmentsData
                )
                    ? assignmentsData
                    : []
            )

            setAvailableExaminers(
                Array.isArray(
                    availableData
                )
                    ? availableData
                    : []
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoadingExaminers(
                false
            )
        }
    }

    async function assignExaminer(
        event
    ) {
        event.preventDefault()

        if (
            !stationDetail?.id ||
            !selectedExaminerId
        ) {
            setError(
                'Select an examiner.'
            )

            return
        }

        setAssigningExaminer(
            true
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    '/api/caosce-examiner-assignments',
                    {
                        method:
                            'POST',

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify({
                                caosceStationId:
                                    stationDetail.id,

                                examinerUserId:
                                    selectedExaminerId,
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
                'Unable to assign examiner.'
            )

            setSelectedExaminerId(
                ''
            )

            setMessage(
                data?.message ||
                data?.Message ||
                'Examiner assigned successfully.'
            )

            await loadExaminers(
                stationDetail.id
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setAssigningExaminer(
                false
            )
        }
    }

    async function changeExaminerAssignmentStatus(
        assignment,
        isActive
    ) {
        setChangingExaminerAssignmentId(
            assignment.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-examiner-assignments/${assignment.id}/status`,
                    {
                        method:
                            'PATCH',

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify({
                                isActive,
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
                'Unable to change examiner assignment.'
            )

            setMessage(
                data?.message ||
                data?.Message ||
                'Examiner assignment updated.'
            )

            await loadExaminers(
                stationDetail.id
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setChangingExaminerAssignmentId(
                null
            )
        }
    }

    async function deleteExaminerAssignment(
        assignment
    ) {
        const confirmed =
            window.confirm(
                `Remove ${assignment.examinerName || 'this examiner'} from the station?`
            )

        if (!confirmed) {
            return
        }

        setDeletingExaminerAssignmentId(
            assignment.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-examiner-assignments/${assignment.id}`,
                    {
                        method:
                            'DELETE',

                        headers:
                            getHeaders(),
                    }
                )

            const data =
                await readResponse(
                    response
                )

            await ensureApiSuccess(
                response,
                data,
                'Unable to delete examiner assignment.'
            )

            setMessage(
                data?.message ||
                data?.Message ||
                'Examiner assignment removed.'
            )

            await loadExaminers(
                stationDetail.id
            )

            await refreshStationWorkspace(
                stationDetail.id
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setDeletingExaminerAssignmentId(
                null
            )
        }
    }

    // =========================================================
    // CANDIDATE ALLOCATION
    // =========================================================

    async function openAllocationModal(
        examination
    ) {
        setAllocationExamination(
            examination
        )

        setAllocations([])
        setEligibleCandidates([])
        setSelectedCandidateIds([])
        setCandidateSearch('')

        setError('')
        setMessage('')

        setShowAllocationModal(
            true
        )

        await loadAllocationData(
            examination.id
        )
    }

    async function loadAllocationData(
        examinationId
    ) {
        if (!examinationId) {
            return
        }

        setLoadingAllocations(
            true
        )

        try {
            const [
                allocationsResponse,
                eligibleResponse,
            ] =
                await Promise.all([
                    fetch(
                        `/api/caosce-candidate-allocations?examinationId=${encodeURIComponent(
                            examinationId
                        )}`,
                        {
                            headers:
                                getHeaders(),
                        }
                    ),

                    fetch(
                        `/api/caosce-candidate-allocations/eligible-candidates/${encodeURIComponent(
                            examinationId
                        )}`,
                        {
                            headers:
                                getHeaders(),
                        }
                    ),
                ])

            const allocationData =
                await readResponse(
                    allocationsResponse
                )

            const eligibleData =
                await readResponse(
                    eligibleResponse
                )

            if (
                allocationsResponse.status ===
                401 ||
                eligibleResponse.status ===
                401
            ) {
                throw new Error(
                    'Your session has expired. Please sign in again.'
                )
            }

            if (
                allocationsResponse.status ===
                403 ||
                eligibleResponse.status ===
                403
            ) {
                throw new Error(
                    'You do not have permission to manage CAOSCE candidate allocations.'
                )
            }

            if (
                !allocationsResponse.ok
            ) {
                throw new Error(
                    getErrorMessage(
                        allocationData,
                        'Unable to load CAOSCE candidate allocations.'
                    )
                )
            }

            if (
                !eligibleResponse.ok
            ) {
                throw new Error(
                    getErrorMessage(
                        eligibleData,
                        'Unable to load eligible CAOSCE candidates.'
                    )
                )
            }

            setAllocations(
                Array.isArray(
                    allocationData
                )
                    ? allocationData
                    : []
            )

            setEligibleCandidates(
                Array.isArray(
                    eligibleData
                )
                    ? eligibleData
                    : []
            )
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setLoadingAllocations(
                false
            )
        }
    }

    function closeAllocationModal() {
        if (
            allocatingCandidates ||
            removingAllocationId
        ) {
            return
        }

        setShowAllocationModal(
            false
        )

        setAllocationExamination(
            null
        )

        setAllocations([])
        setEligibleCandidates([])
        setSelectedCandidateIds([])
        setCandidateSearch('')
    }

    const filteredEligibleCandidates =
        useMemo(
            () => {
                const search =
                    candidateSearch
                        .trim()
                        .toLowerCase()

                if (!search) {
                    return eligibleCandidates
                }

                return eligibleCandidates.filter(
                    (candidate) => {
                        const searchable = [
                            candidate.candidateName,
                            candidate.firstName,
                            candidate.middleName,
                            candidate.lastName,
                            candidate.examinationNumber,
                            candidate.registrationNumber,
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
                eligibleCandidates,
                candidateSearch,
            ]
        )

    function toggleCandidate(
        candidateId
    ) {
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

    function selectAllEligibleCandidates() {
        setSelectedCandidateIds(
            filteredEligibleCandidates.map(
                (candidate) =>
                    candidate.id
            )
        )
    }

    function clearCandidateSelection() {
        setSelectedCandidateIds(
            []
        )
    }

    async function allocateCandidates(
        event
    ) {
        event.preventDefault()

        if (
            !allocationExamination?.id
        ) {
            return
        }

        if (
            selectedCandidateIds.length ===
            0
        ) {
            setError(
                'Select at least one candidate.'
            )

            return
        }

        setAllocatingCandidates(
            true
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    '/api/caosce-candidate-allocations/bulk',
                    {
                        method:
                            'POST',

                        headers:
                            getHeaders(
                                true
                            ),

                        body:
                            JSON.stringify({
                                caosceExaminationId:
                                    allocationExamination.id,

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
                    'You do not have permission to allocate CAOSCE candidates.'
                )
            }

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        'Unable to allocate candidates to the CAOSCE examination.'
                    )
                )
            }

            const allocated =
                data?.allocated ??
                selectedCandidateIds.length

            const rejected =
                data?.rejected ??
                0

            if (rejected > 0) {
                setMessage(
                    `${allocated} candidate(s) allocated successfully. ${rejected} candidate(s) were rejected.`
                )
            } else {
                setMessage(
                    `${allocated} candidate(s) allocated successfully.`
                )
            }

            setSelectedCandidateIds(
                []
            )

            await loadAllocationData(
                allocationExamination.id
            )

            await loadPage()
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setAllocatingCandidates(
                false
            )
        }
    }

    async function resetCaosceCandidate(
        allocation
    ) {
        const reason = window.prompt(
            `Reason for resetting ${allocation.candidateName || 'this candidate'} CAOSCE?`
        )

        if (!reason?.trim()) {
            return
        }

        const confirmed = window.confirm(
            `Reset ${allocation.candidateName || 'this candidate'} for "${allocationExamination?.name || 'this CAOSCE examination'}"?\n\nAll six station attempts, Question-station answers, Procedure-station checklist scores and published CAOSCE result will be cleared. The Research Project score will be preserved.`
        )

        if (!confirmed) {
            return
        }

        setResettingAllocationId(
            allocation.id
        )
        setError('')
        setMessage('')

        try {
            const response = await fetch(
                `/api/caosce-candidates/${allocation.id}/reset`,
                {
                    method: 'POST',
                    headers: getHeaders(true),
                    body: JSON.stringify({
                        reason: reason.trim(),
                    }),
                }
            )

            const data = await readResponse(
                response
            )

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        'Unable to reset the CAOSCE candidate.'
                    )
                )
            }

            setMessage(
                data?.message ||
                data?.Message ||
                'CAOSCE candidate reset successfully.'
            )

            if (allocationExamination?.id) {
                await loadAllocationData(
                    allocationExamination.id
                )
            }

            await loadPage()
        } catch (err) {
            setError(err.message)
        } finally {
            setResettingAllocationId(null)
        }
    }

    async function resetAllCaosceCandidates(
        examination
    ) {
        const reason = window.prompt(
            `Reason for resetting ALL candidates for "${examination.name}"?`
        )

        if (!reason?.trim()) {
            return
        }

        const confirmed = window.confirm(
            `RESET ALL CAOSCE CANDIDATES for "${examination.name}"?\n\nEvery allocated candidate will return to six Pending stations. Question answers, Procedure checklist scores and published CAOSCE results will be cleared. Research Project scores will be preserved.`
        )

        if (!confirmed) {
            return
        }

        setResettingAllCandidates(true)
        setError('')
        setMessage('')

        try {
            const response = await fetch(
                `/api/caosce-candidates/reset-examination/${examination.id}`,
                {
                    method: 'POST',
                    headers: getHeaders(true),
                    body: JSON.stringify({
                        reason: reason.trim(),
                    }),
                }
            )

            const data = await readResponse(
                response
            )

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        'Unable to reset all CAOSCE candidates.'
                    )
                )
            }

            setMessage(
                data?.message ||
                data?.Message ||
                'All CAOSCE candidates reset successfully.'
            )

            await loadPage()
        } catch (err) {
            setError(err.message)
        } finally {
            setResettingAllCandidates(false)
        }
    }

    async function removeAllocation(
        allocation
    ) {
        const confirmed =
            window.confirm(
                `Remove ${allocation.candidateName} from "${allocation.examinationName}"?`
            )

        if (!confirmed) {
            return
        }

        setRemovingAllocationId(
            allocation.id
        )

        setError('')
        setMessage('')

        try {
            const response =
                await fetch(
                    `/api/caosce-candidate-allocations/${allocation.id}`,
                    {
                        method:
                            'DELETE',

                        headers:
                            getHeaders(),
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
                    'You do not have permission to remove CAOSCE candidate allocations.'
                )
            }

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        'Unable to remove CAOSCE candidate allocation.'
                    )
                )
            }

            setMessage(
                `${allocation.candidateName} removed from the CAOSCE successfully.`
            )

            await loadAllocationData(
                allocationExamination.id
            )

            await loadPage()
        } catch (err) {
            setError(
                err.message
            )
        } finally {
            setRemovingAllocationId(
                null
            )
        }
    }
    // =========================================================
    // DISPLAY HELPERS
    // =========================================================

    function getProgrammeName(
        examination
    ) {
        if (
            examination.programmeName
        ) {
            return examination.programmeName
        }

        const programme =
            programmes.find(
                (item) =>
                    item.id ===
                    examination.programmeId
            )

        return (
            programme?.name ||
            '—'
        )
    }

    function getPeriodName(
        examination
    ) {
        if (
            examination.examinationPeriodName
        ) {
            if (
                examination.examinationPeriodYear
            ) {
                return `${examination.examinationPeriodName} (${examination.examinationPeriodYear})`
            }

            return examination.examinationPeriodName
        }

        const period =
            periods.find(
                (item) =>
                    item.id ===
                    examination.examinationPeriodId
            )

        if (!period) {
            return '—'
        }

        return `${period.name} (${period.year})`
    }

    function formatDate(
        value
    ) {
        if (!value) {
            return 'Not set'
        }

        if (
            typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(
                value
            )
        ) {
            const [
                year,
                month,
                day,
            ] =
                value.split('-')

            return `${day}/${month}/${year}`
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

        return date.toLocaleDateString()
    }

    function getStatusClass(
        status
    ) {
        return String(
            status || 'Draft'
        )
            .toLowerCase()
    }

    function getStationByNumber(
        number
    ) {
        return stations.find(
            (station) =>
                Number(
                    station.stationNumber
                ) ===
                Number(
                    number
                )
        )
    }

    function questionLabel(
        question
    ) {
        return (
            question.questionText ||
            question.text ||
            question.name ||
            'Question'
        )
    }

    // =========================================================
    // STATISTICS
    // =========================================================

    const draftCount =
        useMemo(
            () =>
                examinations.filter(
                    (x) =>
                        String(
                            x.status
                        ).toLowerCase() ===
                        'draft'
                ).length,
            [examinations]
        )

    const activeCount =
        useMemo(
            () =>
                examinations.filter(
                    (x) =>
                        String(
                            x.status
                        ).toLowerCase() ===
                        'active'
                ).length,
            [examinations]
        )

    const closedCount =
        useMemo(
            () =>
                examinations.filter(
                    (x) =>
                        String(
                            x.status
                        ).toLowerCase() ===
                        'closed'
                ).length,
            [examinations]
        )

    const activeStationCount =
        useMemo(
            () =>
                stations.filter(
                    (station) =>
                        station.isActive !==
                        false
                ).length,
            [stations]
        )

    const configuredQuestionStationCount =
        useMemo(
            () =>
                stations.filter(
                    (station) =>
                        station.isActive !==
                        false &&
                        String(
                            station.stationType ||
                            ''
                        ).toLowerCase() ===
                        'question'
                ).length,
            [stations]
        )

    const configuredProcedureStationCount =
        useMemo(
            () =>
                stations.filter(
                    (station) =>
                        station.isActive !==
                        false &&
                        String(
                            station.stationType ||
                            ''
                        ).toLowerCase() ===
                        'procedure'
                ).length,
            [stations]
        )

    const stationConfigurationComplete =
        activeStationCount === 6 &&
        configuredQuestionStationCount === 3 &&
        configuredProcedureStationCount === 3

    // =========================================================
    // PAGE
    // =========================================================

    return (
        <div className="examinations-page">
            <section className="admin-hero examinations-hero">
                <div>
                    <span className="eyebrow">
                        Clinical Examination
                    </span>

                    <h1>
                        CAOSCE
                    </h1>

                    <p>
                        Configure clinical and objective structured
                        examinations with three Question stations and
                        three Procedure stations.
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
                            + Create CAOSCE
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
                <article className="admin-stat-card">
                    <div className="stat-icon blue">
                        ◎
                    </div>

                    <div>
                        <span>
                            CAOSCE Examinations
                        </span>

                        <strong>
                            {examinations.length}
                        </strong>
                    </div>
                </article>

                <article className="admin-stat-card">
                    <div className="stat-icon purple">
                        ✎
                    </div>

                    <div>
                        <span>
                            Draft
                        </span>

                        <strong>
                            {draftCount}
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
                            {activeCount}
                        </strong>
                    </div>
                </article>

                <article className="admin-stat-card">
                    <div className="stat-icon blue">
                        ✓
                    </div>

                    <div>
                        <span>
                            Closed
                        </span>

                        <strong>
                            {closedCount}
                        </strong>
                    </div>
                </article>
            </section>

            <section className="admin-section-card">
                <div className="admin-section-heading">
                    <div>
                        <span className="eyebrow">
                            CAOSCE Catalogue
                        </span>

                        <h2>
                            Clinical examinations
                        </h2>

                        <p className="section-description">
                            Every CAOSCE must contain exactly six active stations:
                            three Question stations and three Procedure stations.
                        </p>
                    </div>
                </div>

                {loading &&
                    examinations.length === 0 ? (
                    <div className="empty-state">
                        Loading CAOSCE examinations...
                    </div>
                ) : examinations.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-state-icon">
                            ◎
                        </div>

                        <h3>
                            No CAOSCE examinations
                        </h3>

                        <p>
                            Create your first CAOSCE examination and configure
                            its six stations.
                        </p>
                    </div>
                ) : (
                    <div className="session-table-wrap">
                        <table className="session-table">
                            <thead>
                                <tr>
                                    <th>Examination</th>
                                    <th>Programme</th>
                                    <th>Period</th>
                                    <th>Date</th>
                                    <th>Venue</th>
                                    <th>Pass Mark</th>
                                    <th>Stations</th>
                                    <th>Status</th>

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
                                        const busy =
                                            changingStatusId ===
                                            examination.id

                                        const stationCount =
                                            examination.activeStations ??
                                            '—'

                                        const catalogueQuestionCount =
                                            examination.questionStations ??
                                            '—'

                                        const catalogueProcedureCount =
                                            examination.procedureStations ??
                                            '—'

                                        return (
                                            <tr
                                                key={examination.id}
                                            >
                                                <td>
                                                    <strong>
                                                        {examination.name}
                                                    </strong>

                                                    <span className="table-subtext">
                                                        {examination.code}
                                                    </span>
                                                </td>

                                                <td>
                                                    {getProgrammeName(
                                                        examination
                                                    )}
                                                </td>

                                                <td>
                                                    {getPeriodName(
                                                        examination
                                                    )}
                                                </td>

                                                <td>
                                                    {formatDate(
                                                        examination.examinationDate
                                                    )}
                                                </td>

                                                <td>
                                                    {examination.venue ||
                                                        '—'}
                                                </td>

                                                <td>
                                                    {
                                                        examination.passMarkPercentage
                                                    }
                                                    %
                                                </td>

                                                <td>
                                                    <strong>
                                                        {stationCount} / 6
                                                    </strong>

                                                    <span className="table-subtext">
                                                        {catalogueQuestionCount}{' '}
                                                        Question +{' '}
                                                        {catalogueProcedureCount}{' '}
                                                        Procedure
                                                    </span>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`exam-status exam-status-${getStatusClass(
                                                            examination.status
                                                        )}`}
                                                    >
                                                        {examination.status ||
                                                            'Draft'}
                                                    </span>
                                                </td>

                                                {canManage && (
                                                    <td>
                                                        <div className="exam-actions">
                                                            <button
                                                                type="button"
                                                                className="question-action-button primary"
                                                                onClick={() =>
                                                                    openStations(
                                                                        examination
                                                                    )
                                                                }
                                                                disabled={busy}
                                                            >
                                                                Configure Stations
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="small-action-button"
                                                                onClick={() =>
                                                                    openAllocationModal(
                                                                        examination
                                                                    )
                                                                }
                                                                disabled={busy}
                                                            >
                                                                Candidates
                                                                {Number(
                                                                    examination.candidateCount ??
                                                                    0
                                                                ) > 0
                                                                    ? ` (${examination.candidateCount})`
                                                                    : ''}
                                                            </button>

                                                            {examination.status === 'Active' && (
                                                                <button
                                                                    type="button"
                                                                    className="exam-reset-button"
                                                                    onClick={() =>
                                                                        resetAllCaosceCandidates(
                                                                            examination
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        busy ||
                                                                        resettingAllCandidates
                                                                    }
                                                                    title="Reset all allocated CAOSCE candidates"
                                                                >
                                                                    {resettingAllCandidates
                                                                        ? 'Resetting...'
                                                                        : 'Reset All'}
                                                                </button>
                                                            )}

                                                            <ExamPauseButton examination={examination} kind="caosce" token={token} onChanged={loadPage} onError={setError} />
                                                            {examination.status ===
                                                                'Draft' && (
                                                                    <button
                                                                        type="button"
                                                                        className="small-action-button"
                                                                        onClick={() =>
                                                                            changeStatus(
                                                                                examination,
                                                                                'Active'
                                                                            )
                                                                        }
                                                                        disabled={busy}
                                                                    >
                                                                        {busy
                                                                            ? 'Working...'
                                                                            : 'Activate'}
                                                                    </button>
                                                                )}

                                                            {examination.status ===
                                                                'Active' && (
                                                                    <button
                                                                        type="button"
                                                                        className="small-action-button"
                                                                        onClick={() =>
                                                                            changeStatus(
                                                                                examination,
                                                                                'Closed'
                                                                            )
                                                                        }
                                                                        disabled={busy}
                                                                    >
                                                                        {busy
                                                                            ? 'Working...'
                                                                            : 'Close'}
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
          CREATE CAOSCE MODAL
          ===================================================== */}

            {showCreateModal && (
                <div className="modal-backdrop">
                    <div className="modal-card examination-modal">
                        <div className="modal-heading">
                            <div>
                                <span className="eyebrow">
                                    New Clinical Examination
                                </span>

                                <h2>
                                    Create CAOSCE
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="modal-close"
                                onClick={closeCreateModal}
                                disabled={saving}
                            >
                                ×
                            </button>
                        </div>

                        <div className="candidate-password-note">
                            After creating the examination, configure exactly
                            six stations: three Question stations and three
                            Procedure stations.
                        </div>

                        <form
                            onSubmit={createExamination}
                        >
                            <div className="exam-form-grid">
                                <div className="exam-form-full">
                                    <label>
                                        Examination Period *
                                    </label>

                                    <select
                                        name="examinationPeriodId"
                                        value={
                                            form.examinationPeriodId
                                        }
                                        onChange={updateForm}
                                        required
                                    >
                                        <option value="">
                                            Select examination period
                                        </option>

                                        {periods.map(
                                            (period) => (
                                                <option
                                                    key={period.id}
                                                    value={period.id}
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
                                        Programme *
                                    </label>

                                    <select
                                        name="programmeId"
                                        value={
                                            form.programmeId
                                        }
                                        onChange={updateForm}
                                        required
                                    >
                                        <option value="">
                                            Select programme
                                        </option>

                                        {activeProgrammes.map(
                                            (programme) => (
                                                <option
                                                    key={programme.id}
                                                    value={programme.id}
                                                >
                                                    {programme.name}
                                                    {programme.code
                                                        ? ` (${programme.code})`
                                                        : ''}
                                                </option>
                                            )
                                        )}
                                    </select>
                                </div>

                                <div className="exam-form-full">
                                    <label>
                                        CAOSCE Name *
                                    </label>

                                    <input
                                        type="text"
                                        name="name"
                                        value={form.name}
                                        onChange={updateForm}
                                        placeholder="e.g. Registered Nurse CAOSCE 2026"
                                        required
                                    />
                                </div>

                                <div>
                                    <label>
                                        Code *
                                    </label>

                                    <input
                                        type="text"
                                        name="code"
                                        value={form.code}
                                        onChange={updateForm}
                                        placeholder="e.g. RN-CAOSCE-2026"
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
                                        onChange={updateForm}
                                        required
                                    />
                                </div>

                                <div>
                                    <label>
                                        Examination Date
                                    </label>

                                    <input
                                        type="date"
                                        name="examinationDate"
                                        value={
                                            form.examinationDate
                                        }
                                        onChange={updateForm}
                                    />
                                </div>

                                <div>
                                    <label>
                                        Venue
                                    </label>

                                    <input
                                        type="text"
                                        name="venue"
                                        value={form.venue}
                                        onChange={updateForm}
                                        placeholder="e.g. Clinical Skills Centre"
                                    />
                                </div>
                            </div>

                            <div className="question-full-field">
                                <label>
                                    General Instructions
                                </label>

                                <textarea
                                    name="instructions"
                                    value={form.instructions}
                                    onChange={updateForm}
                                    rows="4"
                                    placeholder="General instructions applicable to the CAOSCE examination..."
                                />
                            </div>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={closeCreateModal}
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
                                        : 'Create CAOSCE'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* =====================================================
          STATION CONFIGURATION
          ===================================================== */}

            {selectedExamination && (
                <div className="modal-backdrop">
                    <div className="modal-card question-modal">
                        <div className="modal-heading">
                            <div>
                                <span className="eyebrow">
                                    Station Configuration
                                </span>

                                <h2>
                                    {selectedExamination.name}
                                </h2>

                                <p className="section-description">
                                    Configure exactly three Question stations and
                                    three Procedure stations.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="modal-close"
                                onClick={closeStations}
                                disabled={
                                    loadingStations ||
                                    savingStation
                                }
                            >
                                ×
                            </button>
                        </div>

                        <div className="recovery-summary">
                            <div>
                                <span>
                                    Code
                                </span>

                                <strong>
                                    {selectedExamination.code}
                                </strong>
                            </div>

                            <div>
                                <span>
                                    Active Stations
                                </span>

                                <strong>
                                    {activeStationCount} / 6
                                </strong>
                            </div>

                            <div>
                                <span>
                                    Question
                                </span>

                                <strong>
                                    {configuredQuestionStationCount} / 3
                                </strong>
                            </div>

                            <div>
                                <span>
                                    Procedure
                                </span>

                                <strong>
                                    {configuredProcedureStationCount} / 3
                                </strong>
                            </div>
                        </div>

                        {stationConfigurationComplete ? (
                            <div className="alert success">
                                Station structure is complete:
                                3 Question stations and 3 Procedure stations.
                            </div>
                        ) : (
                            <div className="candidate-password-note">
                                This examination cannot be activated until all
                                six active stations have been configured:
                                exactly three Question stations and three
                                Procedure stations.
                            </div>
                        )}

                        {selectedExamination.status !==
                            'Draft' && (
                                <div className="candidate-password-note">
                                    This CAOSCE is currently{' '}
                                    <strong>
                                        {selectedExamination.status}
                                    </strong>
                                    . Station structure and content can only be
                                    changed while the examination is Draft.
                                </div>
                            )}

                        {loadingStations ? (
                            <div className="empty-state">
                                Loading stations...
                            </div>
                        ) : (
                            <div className="caosce-station-grid">
                                {[1, 2, 3, 4, 5, 6].map(
                                    (stationNumber) => {
                                        const station =
                                            getStationByNumber(
                                                stationNumber
                                            )

                                        const deleting =
                                            deletingStationId ===
                                            station?.id

                                        if (!station) {
                                            return (
                                                <article
                                                    className="caosce-station-card empty"
                                                    key={stationNumber}
                                                >
                                                    <div className="caosce-station-number">
                                                        {stationNumber}
                                                    </div>

                                                    <div className="caosce-station-content">
                                                        <span className="eyebrow">
                                                            Station{' '}
                                                            {stationNumber}
                                                        </span>

                                                        <h3>
                                                            Not configured
                                                        </h3>

                                                        <p>
                                                            Create this station and choose
                                                            whether it is a Question or
                                                            Procedure station.
                                                        </p>
                                                    </div>

                                                    {selectedExamination.status ===
                                                        'Draft' && (
                                                            <button
                                                                type="button"
                                                                className="primary-button compact"
                                                                onClick={() =>
                                                                    openCreateStation(
                                                                        stationNumber
                                                                    )
                                                                }
                                                            >
                                                                + Configure
                                                            </button>
                                                        )}
                                                </article>
                                            )
                                        }

                                        const questionStation =
                                            String(
                                                station.stationType
                                            ).toLowerCase() ===
                                            'question'

                                        return (
                                            <article
                                                className={`caosce-station-card ${String(
                                                    station.stationType ||
                                                    ''
                                                ).toLowerCase()}`}
                                                key={station.id}
                                            >
                                                <div className="caosce-station-card-top">
                                                    <div className="caosce-station-number">
                                                        {station.stationNumber}
                                                    </div>

                                                    <span
                                                        className={`exam-status ${questionStation
                                                                ? 'exam-status-published'
                                                                : 'exam-status-active'
                                                            }`}
                                                    >
                                                        {station.stationType}
                                                    </span>
                                                </div>

                                                <div className="caosce-station-content">
                                                    <h3>
                                                        {station.name}
                                                    </h3>

                                                    <span className="table-subtext">
                                                        {station.stationCode}
                                                    </span>

                                                    <div className="caosce-station-meta">
                                                        <span>
                                                            Duration
                                                            <strong>
                                                                {station.durationMinutes}{' '}
                                                                min
                                                            </strong>
                                                        </span>

                                                        <span>
                                                            Maximum Score
                                                            <strong>
                                                                {station.maximumScore ?? 0}
                                                            </strong>
                                                        </span>

                                                        {questionStation ? (
                                                            <span>
                                                                Questions
                                                                <strong>
                                                                    {station.questionCount ?? 0}
                                                                </strong>
                                                            </span>
                                                        ) : (
                                                            <>
                                                                <span>
                                                                    Checklist
                                                                    <strong>
                                                                        {station.checklistItemCount ?? 0}
                                                                    </strong>
                                                                </span>

                                                                <span>
                                                                    Examiners
                                                                    <strong>
                                                                        {station.examinerCount ?? 0}
                                                                    </strong>
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="exam-actions">
                                                    <button
                                                        type="button"
                                                        className="question-action-button primary"
                                                        onClick={() =>
                                                            openStationContent(
                                                                station
                                                            )
                                                        }
                                                    >
                                                        {questionStation
                                                            ? 'Manage Questions'
                                                            : 'Manage Procedure'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="small-action-button"
                                                        onClick={() =>
                                                            openEditStation(
                                                                station
                                                            )
                                                        }
                                                        disabled={
                                                            selectedExamination.status !==
                                                            'Draft' ||
                                                            deleting
                                                        }
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="exam-cancel-button"
                                                        onClick={() =>
                                                            deleteStation(
                                                                station
                                                            )
                                                        }
                                                        disabled={
                                                            selectedExamination.status !==
                                                            'Draft' ||
                                                            deleting
                                                        }
                                                    >
                                                        {deleting
                                                            ? 'Deleting...'
                                                            : 'Delete'}
                                                    </button>
                                                </div>
                                            </article>
                                        )
                                    }
                                )}
                            </div>
                        )}

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={closeStations}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* =====================================================
          CREATE / EDIT STATION
          ===================================================== */}

            {showStationModal &&
                selectedExamination && (
                    <div className="modal-backdrop caosce-submodal">
                        <div className="modal-card examination-modal">
                            <div className="modal-heading">
                                <div>
                                    <span className="eyebrow">
                                        CAOSCE Station
                                    </span>

                                    <h2>
                                        {editingStation
                                            ? `Edit Station ${editingStation.stationNumber}`
                                            : `Configure Station ${stationForm.stationNumber}`}
                                    </h2>
                                </div>

                                <button
                                    type="button"
                                    className="modal-close"
                                    onClick={closeStationModal}
                                    disabled={savingStation}
                                >
                                    ×
                                </button>
                            </div>

                            <form onSubmit={saveStation}>
                                <div className="exam-form-grid">
                                    <div>
                                        <label>
                                            Station Number *
                                        </label>

                                        <select
                                            name="stationNumber"
                                            value={
                                                stationForm.stationNumber
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                            required
                                        >
                                            <option value="">
                                                Select station
                                            </option>

                                            {[1, 2, 3, 4, 5, 6].map(
                                                (number) => (
                                                    <option
                                                        key={number}
                                                        value={number}
                                                    >
                                                        Station {number}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </div>

                                    <div>
                                        <label>
                                            Station Type *
                                        </label>

                                        <select
                                            name="stationType"
                                            value={
                                                stationForm.stationType
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                            required
                                        >
                                            <option value="">
                                                Select type
                                            </option>

                                            <option value="Question">
                                                Question Station
                                            </option>

                                            <option value="Procedure">
                                                Procedure Station
                                            </option>
                                        </select>
                                    </div>

                                    <div>
                                        <label>
                                            Station Code *
                                        </label>

                                        <input
                                            type="text"
                                            name="stationCode"
                                            value={
                                                stationForm.stationCode
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                            placeholder="e.g. QS-01"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label>
                                            Duration (minutes) *
                                        </label>

                                        <input
                                            type="number"
                                            name="durationMinutes"
                                            min="1"
                                            max="240"
                                            value={
                                                stationForm.durationMinutes
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="exam-form-full">
                                        <label>
                                            Station Name *
                                        </label>

                                        <input
                                            type="text"
                                            name="name"
                                            value={
                                                stationForm.name
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                            placeholder={
                                                stationForm.stationType ===
                                                    'Procedure'
                                                    ? 'e.g. Intramuscular Injection'
                                                    : 'e.g. Cardiovascular Assessment'
                                            }
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="question-full-field">
                                    <label>
                                        Candidate Instructions
                                    </label>

                                    <textarea
                                        name="candidateInstructions"
                                        value={
                                            stationForm.candidateInstructions
                                        }
                                        onChange={
                                            updateStationForm
                                        }
                                        rows="4"
                                        placeholder="Instructions shown to the candidate at this station..."
                                    />
                                </div>

                                <div className="question-full-field">
                                    <label>
                                        Examiner Instructions
                                    </label>

                                    <textarea
                                        name="examinerInstructions"
                                        value={
                                            stationForm.examinerInstructions
                                        }
                                        onChange={
                                            updateStationForm
                                        }
                                        rows="4"
                                        placeholder={
                                            stationForm.stationType ===
                                                'Procedure'
                                                ? 'Instructions for the examiner scoring this procedure...'
                                                : 'Optional examiner or administrator instructions...'
                                        }
                                    />
                                </div>

                                {editingStation && (
                                    <label className="administration-role-option">
                                        <input
                                            type="checkbox"
                                            name="isActive"
                                            checked={
                                                stationForm.isActive
                                            }
                                            onChange={
                                                updateStationForm
                                            }
                                        />

                                        <span>
                                            <strong>
                                                Active Station
                                            </strong>

                                            <small>
                                                Only active stations count toward the
                                                required six CAOSCE stations.
                                            </small>
                                        </span>
                                    </label>
                                )}

                                <div className="modal-actions">
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={closeStationModal}
                                        disabled={savingStation}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="primary-button compact"
                                        disabled={savingStation}
                                    >
                                        {savingStation
                                            ? 'Saving...'
                                            : editingStation
                                                ? 'Update Station'
                                                : 'Create Station'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

            {/* =====================================================
          STATION CONTENT
          ===================================================== */}

            {showStationContentModal &&
                selectedStation && (
                    <div className="modal-backdrop caosce-submodal">
                        <div className="modal-card question-modal">
                            <div className="modal-heading">
                                <div>
                                    <span className="eyebrow">
                                        {selectedStation.stationType ===
                                            'Question'
                                            ? 'Question Station'
                                            : 'Procedure Station'}
                                    </span>

                                    <h2>
                                        Station {selectedStation.stationNumber}:{' '}
                                        {selectedStation.name}
                                    </h2>

                                    <p className="section-description">
                                        {selectedStation.stationCode}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="modal-close"
                                    onClick={closeStationContent}
                                >
                                    ×
                                </button>
                            </div>

                            {canManage && selectedExamination?.status === 'Draft' && stationDetail && (
                                selectedStation.stationType === 'Procedure'
                                  ? <CaosceBulkImport key={selectedStation.id} token={token} kind="checklist" stationId={selectedStation.id} onImported={() => refreshStationWorkspace(selectedStation.id)} />
                                  : <BulkStationQuestions key={selectedStation.id} token={token} stationId={selectedStation.id} programmeId={selectedExamination.programmeId} existingIds={(stationDetail.questions || []).map(q => q.caosceQuestionId)} onImported={() => refreshStationWorkspace(selectedStation.id)} />
                            )}
                            {loadingStationDetail ? (
                                <div className="empty-state">
                                    Loading station configuration...
                                </div>
                            ) : stationDetail ? (
                                <>
                                    <div className="recovery-summary">
                                        <div>
                                            <span>
                                                Station Type
                                            </span>

                                            <strong>
                                                {stationDetail.stationType}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                Duration
                                            </span>

                                            <strong>
                                                {stationDetail.durationMinutes}{' '}
                                                min
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                Maximum Score
                                            </span>

                                            <strong>
                                                {stationDetail.maximumScore ?? 0}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>
                                                Status
                                            </span>

                                            <strong>
                                                {stationDetail.isActive !== false
                                                    ? 'Active'
                                                    : 'Inactive'}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="candidate-password-note">
                                        Maximum Score is calculated automatically.
                                        {stationDetail.stationType ===
                                            'Question'
                                            ? ' It is the total of the MaximumMark values for all attached questions.'
                                            : ' It is the total of MaximumMark for all active checklist criteria.'}
                                    </div>

                                    {/* =========================================
                      QUESTION STATION
                      ========================================= */}

                                    {stationDetail.stationType ===
                                        'Question' && (
                                            <>
                                                <section className="admin-section-card">
                                                    <div className="admin-section-heading">
                                                        <div>
                                                            <span className="eyebrow">
                                                                Attached Questions
                                                            </span>

                                                            <h3>
                                                                Question Station Content
                                                            </h3>
                                                        </div>
                                                    </div>

                                                    {(
                                                        stationDetail.questions ||
                                                        []
                                                    ).length === 0 ? (
                                                        <div className="empty-state">
                                                            <h3>
                                                                No questions attached
                                                            </h3>

                                                            <p>
                                                                Add at least one approved
                                                                SingleChoice question before
                                                                activating this CAOSCE.
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <div className="session-table-wrap">
                                                            <table className="session-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>
                                                                            Order
                                                                        </th>

                                                                        <th>
                                                                            Question
                                                                        </th>

                                                                        <th>
                                                                            Programme
                                                                        </th>

                                                                        <th>
                                                                            Difficulty
                                                                        </th>

                                                                        <th>
                                                                            Mark
                                                                        </th>

                                                                        {selectedExamination?.status ===
                                                                            'Draft' && (
                                                                                <th>
                                                                                    Action
                                                                                </th>
                                                                            )}
                                                                    </tr>
                                                                </thead>

                                                                <tbody>
                                                                    {(
                                                                        stationDetail.questions ||
                                                                        []
                                                                    ).map(
                                                                        (question) => (
                                                                            <tr
                                                                                key={question.id}
                                                                            >
                                                                                <td>
                                                                                    {question.displayOrder}
                                                                                </td>

                                                                                <td>
                                                                                    <strong>
                                                                                        {question.questionText}
                                                                                    </strong>

                                                                                    <span className="table-subtext">
                                                                                        {question.questionType}
                                                                                    </span>
                                                                                </td>

                                                                                <td>
                                                                                    {selectedExamination?.programmeName || 'Programme'}

                                                                                    <span className="table-subtext">
                                                                                        CAOSCE
                                                                                    </span>
                                                                                </td>

                                                                                <td>
                                                                                    {question.difficultyLevel ||
                                                                                        '—'}
                                                                                </td>

                                                                                <td>
                                                                                    <strong>
                                                                                        {question.maximumMark}
                                                                                    </strong>
                                                                                </td>

                                                                                {selectedExamination?.status ===
                                                                                    'Draft' && (
                                                                                        <td>
                                                                                            <button
                                                                                                type="button"
                                                                                                className="exam-cancel-button"
                                                                                                onClick={() =>
                                                                                                    removeQuestionFromStation(
                                                                                                        question
                                                                                                    )
                                                                                                }
                                                                                                disabled={
                                                                                                    removingQuestionId ===
                                                                                                    question.id
                                                                                                }
                                                                                            >
                                                                                                {removingQuestionId ===
                                                                                                    question.id
                                                                                                    ? 'Removing...'
                                                                                                    : 'Remove'}
                                                                                            </button>
                                                                                        </td>
                                                                                    )}
                                                                            </tr>
                                                                        )
                                                                    )}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </section>

                                                {selectedExamination?.status ===
                                                    'Draft' && (
                                                        <section className="admin-section-card">
                                                            <div className="admin-section-heading">
                                                                <div>
                                                                    <span className="eyebrow">
                                                                        Question Bank
                                                                    </span>

                                                                    <h3>
                                                                        Add Question
                                                                    </h3>
                                                                </div>
                                                            </div>

                                                            <div className="question-full-field">
                                                                <label>
                                                                    Search Questions
                                                                </label>

                                                                <input
                                                                    type="search"
                                                                    value={questionSearch}
                                                                    onChange={(event) =>
                                                                        setQuestionSearch(
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                    placeholder="Search CAOSCE question text, programme or difficulty..."
                                                                />
                                                            </div>

                                                            <form
                                                                onSubmit={
                                                                    addQuestionToStation
                                                                }
                                                            >
                                                                <div className="question-full-field">
                                                                    <label>
                                                                        Approved Question
                                                                    </label>

                                                                    <select
                                                                        value={
                                                                            selectedQuestionId
                                                                        }
                                                                        onChange={(event) =>
                                                                            setSelectedQuestionId(
                                                                                event.target.value
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            loadingQuestionBank
                                                                        }
                                                                        required
                                                                    >
                                                                        <option value="">
                                                                            {loadingQuestionBank
                                                                                ? 'Loading questions...'
                                                                                : 'Select question'}
                                                                        </option>

                                                                        {eligibleQuestions.map(
                                                                            (question) => (
                                                                                <option
                                                                                    key={question.id}
                                                                                    value={question.id}
                                                                                >
                                                                                    {questionLabel(
                                                                                        question
                                                                                    )}
                                                                                    {' — '}
                                                                                    {question.maximumMark ??
                                                                                        0}{' '}
                                                                                    mark(s)
                                                                                </option>
                                                                            )
                                                                        )}
                                                                    </select>
                                                                </div>

                                                                {eligibleQuestions.length ===
                                                                    0 &&
                                                                    !loadingQuestionBank && (
                                                                        <div className="candidate-password-note">
                                                                            No eligible approved
                                                                            SingleChoice questions are
                                                                            currently available.
                                                                        </div>
                                                                    )}

                                                                <div className="modal-actions">
                                                                    <button
                                                                        type="submit"
                                                                        className="primary-button compact"
                                                                        disabled={
                                                                            addingQuestion ||
                                                                            !selectedQuestionId
                                                                        }
                                                                    >
                                                                        {addingQuestion
                                                                            ? 'Adding...'
                                                                            : 'Add Question'}
                                                                    </button>
                                                                </div>
                                                            </form>
                                                        </section>
                                                    )}
                                            </>
                                        )}

                                    {/* =========================================
                      PROCEDURE STATION
                      ========================================= */}

                                    {stationDetail.stationType ===
                                        'Procedure' && (
                                            <>
                                                <section className="admin-section-card">
                                                    <div className="admin-section-heading">
                                                        <div>
                                                            <span className="eyebrow">
                                                                Procedure Checklist
                                                            </span>

                                                            <h3>
                                                                Examiner Criteria
                                                            </h3>

                                                            <p className="section-description">
                                                                Set a maximum mark for each
                                                                criterion. The procedure total is
                                                                calculated automatically.
                                                            </p>
                                                        </div>

                                                        {selectedExamination?.status ===
                                                            'Draft' && (
                                                                <button
                                                                    type="button"
                                                                    className="primary-button compact"
                                                                    onClick={
                                                                        startCreateChecklistItem
                                                                    }
                                                                >
                                                                    + Add Criterion
                                                                </button>
                                                            )}
                                                    </div>

                                                    {(
                                                        stationDetail.checklistItems ||
                                                        []
                                                    ).length === 0 ? (
                                                        <div className="empty-state">
                                                            <h3>
                                                                No checklist criteria
                                                            </h3>

                                                            <p>
                                                                Add at least one active examiner
                                                                checklist criterion.
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <div className="session-table-wrap">
                                                            <table className="session-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>
                                                                            Order
                                                                        </th>

                                                                        <th>
                                                                            Criterion
                                                                        </th>

                                                                        <th>
                                                                            Maximum Mark
                                                                        </th>

                                                                        <th>
                                                                            Critical
                                                                        </th>

                                                                        <th>
                                                                            Status
                                                                        </th>

                                                                        {selectedExamination?.status ===
                                                                            'Draft' && (
                                                                                <th>
                                                                                    Action
                                                                                </th>
                                                                            )}
                                                                    </tr>
                                                                </thead>

                                                                <tbody>
                                                                    {(
                                                                        stationDetail.checklistItems ||
                                                                        []
                                                                    ).map(
                                                                        (item) => (
                                                                            <tr
                                                                                key={item.id}
                                                                            >
                                                                                <td>
                                                                                    {item.displayOrder}
                                                                                </td>

                                                                                <td>
                                                                                    <strong>
                                                                                        {item.criterion}
                                                                                    </strong>

                                                                                    {item.description && (
                                                                                        <span className="table-subtext">
                                                                                            {item.description}
                                                                                        </span>
                                                                                    )}
                                                                                </td>

                                                                                <td>
                                                                                    <strong>
                                                                                        {item.maximumMark}
                                                                                    </strong>
                                                                                </td>

                                                                                <td>
                                                                                    {item.isCritical
                                                                                        ? 'Yes'
                                                                                        : 'No'}
                                                                                </td>

                                                                                <td>
                                                                                    <span
                                                                                        className={
                                                                                            item.isActive
                                                                                                ? 'question-status approved'
                                                                                                : 'question-status rejected'
                                                                                        }
                                                                                    >
                                                                                        {item.isActive
                                                                                            ? 'Active'
                                                                                            : 'Inactive'}
                                                                                    </span>
                                                                                </td>

                                                                                {selectedExamination?.status ===
                                                                                    'Draft' && (
                                                                                        <td>
                                                                                            <div className="exam-actions">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="small-action-button"
                                                                                                    onClick={() =>
                                                                                                        startEditChecklistItem(
                                                                                                            item
                                                                                                        )
                                                                                                    }
                                                                                                >
                                                                                                    Edit
                                                                                                </button>

                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="exam-cancel-button"
                                                                                                    onClick={() =>
                                                                                                        deleteChecklistItem(
                                                                                                            item
                                                                                                        )
                                                                                                    }
                                                                                                    disabled={
                                                                                                        deletingChecklistId ===
                                                                                                        item.id
                                                                                                    }
                                                                                                >
                                                                                                    {deletingChecklistId ===
                                                                                                        item.id
                                                                                                        ? 'Deleting...'
                                                                                                        : 'Delete'}
                                                                                                </button>
                                                                                            </div>
                                                                                        </td>
                                                                                    )}
                                                                            </tr>
                                                                        )
                                                                    )}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}

                                                    {selectedExamination?.status ===
                                                        'Draft' &&
                                                        (
                                                            checklistForm.displayOrder ||
                                                            editingChecklistItem
                                                        ) && (
                                                            <form
                                                                onSubmit={
                                                                    saveChecklistItem
                                                                }
                                                            >
                                                                <div className="exam-form-grid">
                                                                    <div>
                                                                        <label>
                                                                            Display Order *
                                                                        </label>

                                                                        <input
                                                                            type="number"
                                                                            name="displayOrder"
                                                                            min="1"
                                                                            value={
                                                                                checklistForm.displayOrder
                                                                            }
                                                                            onChange={
                                                                                updateChecklistForm
                                                                            }
                                                                            required
                                                                        />
                                                                    </div>

                                                                    <div>
                                                                        <label>
                                                                            Maximum Mark *
                                                                        </label>

                                                                        <input
                                                                            type="number"
                                                                            name="maximumMark"
                                                                            min="0.01"
                                                                            step="0.01"
                                                                            value={
                                                                                checklistForm.maximumMark
                                                                            }
                                                                            onChange={
                                                                                updateChecklistForm
                                                                            }
                                                                            required
                                                                        />
                                                                    </div>

                                                                    <div className="exam-form-full">
                                                                        <label>
                                                                            Criterion *
                                                                        </label>

                                                                        <input
                                                                            type="text"
                                                                            name="criterion"
                                                                            value={
                                                                                checklistForm.criterion
                                                                            }
                                                                            onChange={
                                                                                updateChecklistForm
                                                                            }
                                                                            placeholder="e.g. Performs hand hygiene correctly"
                                                                            required
                                                                        />
                                                                    </div>
                                                                </div>

                                                                <div className="question-full-field">
                                                                    <label>
                                                                        Description
                                                                    </label>

                                                                    <textarea
                                                                        name="description"
                                                                        value={
                                                                            checklistForm.description
                                                                        }
                                                                        onChange={
                                                                            updateChecklistForm
                                                                        }
                                                                        rows="3"
                                                                        placeholder="Optional scoring guidance..."
                                                                    />
                                                                </div>

                                                                <div className="exam-options">
                                                                    <label>
                                                                        <input
                                                                            type="checkbox"
                                                                            name="isCritical"
                                                                            checked={
                                                                                checklistForm.isCritical
                                                                            }
                                                                            onChange={
                                                                                updateChecklistForm
                                                                            }
                                                                        />

                                                                        <span>
                                                                            Critical criterion
                                                                        </span>
                                                                    </label>

                                                                    {editingChecklistItem && (
                                                                        <label>
                                                                            <input
                                                                                type="checkbox"
                                                                                name="isActive"
                                                                                checked={
                                                                                    checklistForm.isActive
                                                                                }
                                                                                onChange={
                                                                                    updateChecklistForm
                                                                                }
                                                                            />

                                                                            <span>
                                                                                Active criterion
                                                                            </span>
                                                                        </label>
                                                                    )}
                                                                </div>

                                                                <div className="modal-actions">
                                                                    <button
                                                                        type="button"
                                                                        className="secondary-button"
                                                                        onClick={
                                                                            cancelChecklistEdit
                                                                        }
                                                                        disabled={
                                                                            savingChecklist
                                                                        }
                                                                    >
                                                                        Cancel
                                                                    </button>

                                                                    <button
                                                                        type="submit"
                                                                        className="primary-button compact"
                                                                        disabled={
                                                                            savingChecklist
                                                                        }
                                                                    >
                                                                        {savingChecklist
                                                                            ? 'Saving...'
                                                                            : editingChecklistItem
                                                                                ? 'Update Criterion'
                                                                                : 'Add Criterion'}
                                                                    </button>
                                                                </div>
                                                            </form>
                                                        )}
                                                </section>

                                                {/* =====================================
                          EXAMINERS
                          ===================================== */}

                                                <section className="admin-section-card">
                                                    <div className="admin-section-heading">
                                                        <div>
                                                            <span className="eyebrow">
                                                                Examiner Assignment
                                                            </span>

                                                            <h3>
                                                                Procedure Examiners
                                                            </h3>
                                                        </div>
                                                    </div>

                                                    {loadingExaminers ? (
                                                        <div className="empty-state">
                                                            Loading examiners...
                                                        </div>
                                                    ) : examinerAssignments.length ===
                                                        0 ? (
                                                        <div className="empty-state">
                                                            <h3>
                                                                No examiners assigned
                                                            </h3>
                                                        </div>
                                                    ) : (
                                                        <div className="session-table-wrap">
                                                            <table className="session-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>
                                                                            Examiner
                                                                        </th>

                                                                        <th>
                                                                            Username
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
                                                                    {examinerAssignments.map(
                                                                        (assignment) => {
                                                                            const changing =
                                                                                changingExaminerAssignmentId ===
                                                                                assignment.id

                                                                            const deleting =
                                                                                deletingExaminerAssignmentId ===
                                                                                assignment.id

                                                                            return (
                                                                                <tr
                                                                                    key={
                                                                                        assignment.id
                                                                                    }
                                                                                >
                                                                                    <td>
                                                                                        <strong>
                                                                                            {assignment.examinerName}
                                                                                        </strong>
                                                                                    </td>

                                                                                    <td>
                                                                                        {assignment.examinerUsername}
                                                                                    </td>

                                                                                    <td>
                                                                                        <span
                                                                                            className={
                                                                                                assignment.isActive
                                                                                                    ? 'question-status approved'
                                                                                                    : 'question-status rejected'
                                                                                            }
                                                                                        >
                                                                                            {assignment.isActive
                                                                                                ? 'Active'
                                                                                                : 'Inactive'}
                                                                                        </span>
                                                                                    </td>

                                                                                    {canManage && (
                                                                                        <td>
                                                                                            <div className="exam-actions">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="small-action-button"
                                                                                                    onClick={() =>
                                                                                                        changeExaminerAssignmentStatus(
                                                                                                            assignment,
                                                                                                            !assignment.isActive
                                                                                                        )
                                                                                                    }
                                                                                                    disabled={
                                                                                                        changing ||
                                                                                                        deleting ||
                                                                                                        selectedExamination?.status ===
                                                                                                        'Closed'
                                                                                                    }
                                                                                                >
                                                                                                    {changing
                                                                                                        ? 'Saving...'
                                                                                                        : assignment.isActive
                                                                                                            ? 'Deactivate'
                                                                                                            : 'Activate'}
                                                                                                </button>

                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="exam-cancel-button"
                                                                                                    onClick={() =>
                                                                                                        deleteExaminerAssignment(
                                                                                                            assignment
                                                                                                        )
                                                                                                    }
                                                                                                    disabled={
                                                                                                        changing ||
                                                                                                        deleting ||
                                                                                                        selectedExamination?.status ===
                                                                                                        'Closed'
                                                                                                    }
                                                                                                >
                                                                                                    {deleting
                                                                                                        ? 'Removing...'
                                                                                                        : 'Remove'}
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

                                                    {canManage &&
                                                        selectedExamination?.status !==
                                                        'Closed' && (
                                                            <form
                                                                onSubmit={
                                                                    assignExaminer
                                                                }
                                                            >
                                                                <div className="question-full-field">
                                                                    <label>
                                                                        Assign Examiner
                                                                    </label>

                                                                    <select
                                                                        value={
                                                                            selectedExaminerId
                                                                        }
                                                                        onChange={(event) =>
                                                                            setSelectedExaminerId(
                                                                                event.target.value
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            assigningExaminer ||
                                                                            loadingExaminers
                                                                        }
                                                                    >
                                                                        <option value="">
                                                                            Select examiner
                                                                        </option>

                                                                        {availableExaminers.map(
                                                                            (examiner) => (
                                                                                <option
                                                                                    key={examiner.id}
                                                                                    value={examiner.id}
                                                                                >
                                                                                    {examiner.fullName}{' '}
                                                                                    ({examiner.username})
                                                                                </option>
                                                                            )
                                                                        )}
                                                                    </select>
                                                                </div>

                                                                <div className="modal-actions">
                                                                    <button
                                                                        type="submit"
                                                                        className="primary-button compact"
                                                                        disabled={
                                                                            assigningExaminer ||
                                                                            !selectedExaminerId
                                                                        }
                                                                    >
                                                                        {assigningExaminer
                                                                            ? 'Assigning...'
                                                                            : 'Assign Examiner'}
                                                                    </button>
                                                                </div>
                                                            </form>
                                                        )}
                                                </section>
                                            </>
                                        )}
                                </>
                            ) : null}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={
                                        closeStationContent
                                    }
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            {/* =====================================================
          CAOSCE CANDIDATE ALLOCATION
          ===================================================== */}

            {showAllocationModal &&
                allocationExamination && (
                    <div className="modal-backdrop caosce-submodal">
                        <div className="modal-card question-modal">
                            <div className="modal-heading">
                                <div>
                                    <span className="eyebrow">
                                        Candidate Allocation
                                    </span>

                                    <h2>
                                        Assign CAOSCE Candidates
                                    </h2>

                                    <p className="section-description">
                                        {
                                            allocationExamination.name
                                        }
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="modal-close"
                                    onClick={
                                        closeAllocationModal
                                    }
                                    disabled={
                                        allocatingCandidates ||
                                        Boolean(
                                            removingAllocationId
                                        )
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
                                            allocationExamination.code
                                        }
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Allocated
                                    </span>

                                    <strong>
                                        {
                                            allocations.length
                                        }
                                    </strong>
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

                                <div>
                                    <span>
                                        Selected
                                    </span>

                                    <strong>
                                        {
                                            selectedCandidateIds.length
                                        }
                                    </strong>
                                </div>
                            </div>

                            {allocationExamination.status !==
                                'Draft' && (
                                    <div className="candidate-password-note">
                                        Candidate allocation is
                                        locked because this CAOSCE
                                        is currently{' '}
                                        <strong>
                                            {
                                                allocationExamination.status
                                            }
                                        </strong>
                                        .
                                    </div>
                                )}

                            {loadingAllocations ? (
                                <div className="empty-state">
                                    Loading candidate
                                    allocations...
                                </div>
                            ) : (
                                <>
                                    <section className="admin-section-card">
                                        <div className="admin-section-heading">
                                            <div>
                                                <span className="eyebrow">
                                                    Eligible Candidates
                                                </span>

                                                <h3>
                                                    Select candidates
                                                </h3>
                                            </div>
                                        </div>

                                        {allocationExamination.status ===
                                            'Draft' && (
                                                <>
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
                                                                        event.target
                                                                            .value
                                                                    )
                                                            }
                                                            placeholder="Search by candidate name, examination number or registration number..."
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
                                                                    filteredEligibleCandidates.length
                                                                }{' '}
                                                                eligible candidate(s)
                                                            </span>
                                                        </div>

                                                        <div className="exam-actions">
                                                            <button
                                                                type="button"
                                                                className="secondary-button"
                                                                onClick={
                                                                    selectAllEligibleCandidates
                                                                }
                                                                disabled={
                                                                    allocatingCandidates ||
                                                                    filteredEligibleCandidates.length ===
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
                                                                    allocatingCandidates ||
                                                                    selectedCandidateIds.length ===
                                                                    0
                                                                }
                                                            >
                                                                Clear
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {filteredEligibleCandidates.length ===
                                                        0 ? (
                                                        <div className="empty-state">
                                                            <h3>
                                                                No eligible candidates
                                                            </h3>

                                                            <p>
                                                                There are no
                                                                unallocated eligible
                                                                candidates matching
                                                                this examination and
                                                                search.
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <div className="candidate-assignment-list">
                                                            {filteredEligibleCandidates.map(
                                                                (
                                                                    candidate
                                                                ) => {
                                                                    const selected =
                                                                        selectedCandidateIds.includes(
                                                                            candidate.id
                                                                        )

                                                                    return (
                                                                        <label
                                                                            className={`candidate-assignment-item ${selected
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
                                                                                    allocatingCandidates
                                                                                }
                                                                                onChange={() =>
                                                                                    toggleCandidate(
                                                                                        candidate.id
                                                                                    )
                                                                                }
                                                                            />

                                                                            <div className="candidate-avatar">
                                                                                {[
                                                                                    candidate
                                                                                        .firstName?.[0],
                                                                                    candidate
                                                                                        .lastName?.[0],
                                                                                ]
                                                                                    .filter(
                                                                                        Boolean
                                                                                    )
                                                                                    .join('')
                                                                                    .toUpperCase() ||
                                                                                    'C'}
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
                                                                            </div>

                                                                            <div className="candidate-assignment-state">
                                                                                {selected ? (
                                                                                    <span className="question-status submittedforreview">
                                                                                        Selected
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="table-subtext">
                                                                                        Eligible
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </label>
                                                                    )
                                                                }
                                                            )}
                                                        </div>
                                                    )}

                                                    <form
                                                        onSubmit={
                                                            allocateCandidates
                                                        }
                                                    >
                                                        <div className="modal-actions">
                                                            <button
                                                                type="submit"
                                                                className="primary-button compact"
                                                                disabled={
                                                                    allocatingCandidates ||
                                                                    selectedCandidateIds.length ===
                                                                    0
                                                                }
                                                            >
                                                                {allocatingCandidates
                                                                    ? 'Allocating...'
                                                                    : `Allocate ${selectedCandidateIds.length} Candidate${selectedCandidateIds.length ===
                                                                        1
                                                                        ? ''
                                                                        : 's'
                                                                    }`}
                                                            </button>
                                                        </div>
                                                    </form>
                                                </>
                                            )}
                                    </section>

                                    <section className="admin-section-card">
                                        <div className="admin-section-heading">
                                            <div>
                                                <span className="eyebrow">
                                                    Current Allocation
                                                </span>

                                                <h3>
                                                    Allocated candidates
                                                </h3>
                                            </div>
                                        </div>

                                        {allocations.length ===
                                            0 ? (
                                            <div className="empty-state">
                                                <h3>
                                                    No candidates allocated
                                                </h3>

                                                <p>
                                                    Candidate allocations
                                                    will appear here.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="session-table-wrap">
                                                <table className="session-table">
                                                    <thead>
                                                        <tr>
                                                            <th>
                                                                Candidate
                                                            </th>

                                                            <th>
                                                                Examination No.
                                                            </th>

                                                            <th>
                                                                Stations
                                                            </th>

                                                            <th>
                                                                Status
                                                            </th>

                                                            <th>
                                                                Score
                                                            </th>

                                                            {canManage && (
                                                                <th>
                                                                    Action
                                                                </th>
                                                            )}
                                                        </tr>
                                                    </thead>

                                                    <tbody>
                                                        {allocations.map(
                                                            (
                                                                allocation
                                                            ) => {
                                                                const started =
                                                                    Number(
                                                                        allocation.completedStations ??
                                                                        0
                                                                    ) >
                                                                    0 ||
                                                                    Number(
                                                                        allocation.inProgressStations ??
                                                                        0
                                                                    ) >
                                                                    0

                                                                const removing =
                                                                    removingAllocationId ===
                                                                    allocation.id

                                                                return (
                                                                    <tr
                                                                        key={
                                                                            allocation.id
                                                                        }
                                                                    >
                                                                        <td>
                                                                            <strong>
                                                                                {
                                                                                    allocation.candidateName
                                                                                }
                                                                            </strong>

                                                                            <span className="table-subtext">
                                                                                {allocation.registrationNumber ||
                                                                                    '—'}
                                                                            </span>
                                                                        </td>

                                                                        <td>
                                                                            {
                                                                                allocation.examinationNumber
                                                                            }
                                                                        </td>

                                                                        <td>
                                                                            <strong>
                                                                                {
                                                                                    allocation.completedStations
                                                                                }{' '}
                                                                                /{' '}
                                                                                {
                                                                                    allocation.totalStations
                                                                                }
                                                                            </strong>

                                                                            <span className="table-subtext">
                                                                                {
                                                                                    allocation.pendingStations
                                                                                }{' '}
                                                                                pending
                                                                            </span>
                                                                        </td>

                                                                        <td>
                                                                            <span
                                                                                className={`exam-status exam-status-${String(
                                                                                    allocation.status ||
                                                                                    'Pending'
                                                                                ).toLowerCase()}`}
                                                                            >
                                                                                {allocation.status ||
                                                                                    'Pending'}
                                                                            </span>
                                                                        </td>

                                                                        <td>
                                                                            {allocation.maximumScore >
                                                                                0
                                                                                ? `${allocation.score ?? 0} / ${allocation.maximumScore}`
                                                                                : 'Not scored'}
                                                                        </td>

                                                                        {canManage && (
                                                                            <td>
                                                                                <div className="exam-actions">
                                                                                    <button
                                                                                        type="button"
                                                                                        className="exam-reset-button"
                                                                                        onClick={() =>
                                                                                            resetCaosceCandidate(
                                                                                                allocation
                                                                                            )
                                                                                        }
                                                                                        disabled={
                                                                                            resettingAllocationId ===
                                                                                            allocation.id
                                                                                        }
                                                                                        title="Reset all six stations for this candidate"
                                                                                    >
                                                                                        {resettingAllocationId ===
                                                                                            allocation.id
                                                                                            ? 'Resetting...'
                                                                                            : 'Reset Candidate'}
                                                                                    </button>

                                                                                    <button
                                                                                        type="button"
                                                                                        className="exam-cancel-button"
                                                                                        onClick={() =>
                                                                                            removeAllocation(
                                                                                                allocation
                                                                                            )
                                                                                        }
                                                                                        disabled={
                                                                                            started ||
                                                                                            removing
                                                                                        }
                                                                                        title={
                                                                                            started
                                                                                                ? 'This candidate has already started one or more stations.'
                                                                                                : 'Remove candidate allocation'
                                                                                        }
                                                                                    >
                                                                                        {removing
                                                                                            ? 'Removing...'
                                                                                            : 'Remove'}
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
                                </>
                            )}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={
                                        closeAllocationModal
                                    }
                                    disabled={
                                        allocatingCandidates ||
                                        Boolean(
                                            removingAllocationId
                                        )
                                    }
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
        </div>
    )
}

export default CaosceExaminations