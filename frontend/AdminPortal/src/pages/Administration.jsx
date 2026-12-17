import BrandingSettings from './BrandingSettings'
import { useEffect, useMemo, useState } from 'react'

function Administration({ token, user }) {
  // =========================================================
  // PERMISSIONS
  // =========================================================

  const currentRoles = user?.roles || []

  const isSuperAdministrator =
    currentRoles.includes('SuperAdministrator')

  const canManageAcademicSetup =
    currentRoles.includes('SuperAdministrator') ||
    currentRoles.includes('CentreAdministrator')

  // =========================================================
  // ACTIVE SECTION
  // =========================================================

  const [activeTab, setActiveTab] = useState(
    isSuperAdministrator
      ? 'administrators'
      : 'institutions'
  )

  // =========================================================
  // DATA
  // =========================================================

  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])

  const [institutions, setInstitutions] = useState([])
  const [programmes, setProgrammes] = useState([])
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])

  // =========================================================
  // COMMON STATE
  // =========================================================

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingId, setChangingId] = useState(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // =========================================================
  // ADMINISTRATOR STATE
  // =========================================================

  const [showUserModal, setShowUserModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)

  const [showPasswordModal, setShowPasswordModal] =
    useState(false)

  const [passwordUser, setPasswordUser] = useState(null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [userStatusFilter, setUserStatusFilter] =
    useState('')

  const [userForm, setUserForm] =
    useState(createEmptyUserForm())

  // =========================================================
  // INSTITUTION STATE
  // =========================================================

  const [showInstitutionModal, setShowInstitutionModal] =
    useState(false)

  const [editingInstitution, setEditingInstitution] =
    useState(null)

  const [institutionSearch, setInstitutionSearch] =
    useState('')

  const [institutionStatusFilter, setInstitutionStatusFilter] =
    useState('')

  const [institutionForm, setInstitutionForm] =
    useState(createEmptyInstitutionForm())

  // =========================================================
  // PROGRAMME STATE
  // =========================================================

  const [showProgrammeModal, setShowProgrammeModal] =
    useState(false)

  const [editingProgramme, setEditingProgramme] =
    useState(null)

  const [programmeSearch, setProgrammeSearch] =
    useState('')

  const [programmeStatusFilter, setProgrammeStatusFilter] =
    useState('')

  const [programmeForm, setProgrammeForm] =
    useState(createEmptyProgrammeForm())

  // =========================================================
  // SUBJECT STATE
  // =========================================================

  const [showSubjectModal, setShowSubjectModal] =
    useState(false)

  const [editingSubject, setEditingSubject] =
    useState(null)

  const [subjectSearch, setSubjectSearch] =
    useState('')

  const [subjectProgrammeFilter, setSubjectProgrammeFilter] =
    useState('')

  const [subjectStatusFilter, setSubjectStatusFilter] =
    useState('')

  const [subjectForm, setSubjectForm] =
    useState(createEmptySubjectForm())

  // =========================================================
  // TOPIC STATE
  // =========================================================

  const [showTopicModal, setShowTopicModal] =
    useState(false)

  const [editingTopic, setEditingTopic] =
    useState(null)

  const [topicSearch, setTopicSearch] =
    useState('')

  const [topicSubjectFilter, setTopicSubjectFilter] =
    useState('')

  const [topicStatusFilter, setTopicStatusFilter] =
    useState('')

  const [topicForm, setTopicForm] =
    useState(createEmptyTopicForm())

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (token) {
      loadInitialData()
    }
  }, [token])

  // =========================================================
  // FORM FACTORIES
  // =========================================================

  function createEmptyUserForm() {
    return {
      fullName: '',
      username: '',
      password: '',
      roleIds: [],
    }
  }

  function createEmptyInstitutionForm() {
    return {
      name: '',
      code: '',
      address: '',
      city: '',
      state: '',
      phoneNumber: '',
      email: '',
      isActive: true,
    }
  }

  function createEmptyProgrammeForm() {
    return {
      name: '',
      code: '',
      durationMonths: '',
      description: '',
      isActive: true,
    }
  }

  function createEmptySubjectForm() {
    return {
      programmeId: '',
      name: '',
      code: '',
      passMarkPercentage: '50',
      maximumScore: '100',
      isActive: true,
    }
  }

  function createEmptyTopicForm() {
    return {
      subjectId: '',
      topicName: '',
      topicCode: '',
      description: '',
      displayOrder: '0',
      isActive: true,
    }
  }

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

    if (data?.detail) {
      return `${data?.message || fallback} ${data.detail}`
    }

    return (
      data?.message ||
      data?.Message ||
      data?.title ||
      fallback
    )
  }

  async function request(url) {
    const response = await fetch(url, {
      headers: getHeaders(),
    })

    const data = await readResponse(response)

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
          'Unable to retrieve administration information.'
        )
      )
    }

    return data
  }

  // =========================================================
  // LOAD DATA
  // =========================================================

  async function loadInitialData() {
    setLoading(true)
    setError('')

    try {
      const [
        institutionData,
        programmeData,
        subjectData,
        topicData,
      ] = await Promise.all([
        request('/api/institutions'),
        request('/api/programmes'),
        request('/api/subjects'),
        request('/api/topics'),
      ])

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

      setSubjects(
        Array.isArray(subjectData)
          ? subjectData
          : []
      )

      setTopics(
        Array.isArray(topicData)
          ? topicData
          : []
      )

      if (isSuperAdministrator) {
        const [userData, roleData] = await Promise.all([
          request('/api/administration/users'),
          request('/api/administration/roles'),
        ])

        setUsers(
          Array.isArray(userData)
            ? userData
            : []
        )

        setRoles(
          Array.isArray(roleData)
            ? roleData
            : []
        )
      } else {
        setUsers([])
        setRoles([])
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadUsers() {
    if (!isSuperAdministrator) {
      return
    }

    try {
      const data =
        await request('/api/administration/users')

      setUsers(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadInstitutions() {
    try {
      const data =
        await request('/api/institutions')

      setInstitutions(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadProgrammes() {
    try {
      const data =
        await request('/api/programmes')

      setProgrammes(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadSubjects() {
    try {
      const data =
        await request('/api/subjects')

      setSubjects(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadTopics() {
    try {
      const data =
        await request('/api/topics')

      setTopics(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      setError(err.message)
    }
  }

  // =========================================================
  // TAB NAVIGATION
  // =========================================================

  function changeTab(tab) {
    setActiveTab(tab)
    setError('')
    setMessage('')
  }

  // =========================================================
  // GENERIC FORM UPDATE
  // =========================================================

  function updateForm(setter) {
    return (event) => {
      const {
        name,
        value,
        type,
        checked,
      } = event.target

      setter((current) => ({
        ...current,
        [name]:
          type === 'checkbox'
            ? checked
            : value,
      }))
    }
  }

  const updateUserForm =
    updateForm(setUserForm)

  const updateInstitutionForm =
    updateForm(setInstitutionForm)

  const updateProgrammeForm =
    updateForm(setProgrammeForm)

  const updateSubjectForm =
    updateForm(setSubjectForm)

  const updateTopicForm =
    updateForm(setTopicForm)

  // =========================================================
  // ADMINISTRATOR FILTERS
  // =========================================================

  const filteredUsers = useMemo(() => {
    const search =
      userSearch.trim().toLowerCase()

    return users.filter((adminUser) => {
      if (search) {
        const searchable = [
          adminUser.fullName,
          adminUser.username,
          adminUser.email,
          adminUser.phoneNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        if (!searchable.includes(search)) {
          return false
        }
      }

      if (
        roleFilter &&
        !adminUser.roles?.includes(roleFilter)
      ) {
        return false
      }

      if (
        userStatusFilter === 'active' &&
        !adminUser.isActive
      ) {
        return false
      }

      if (
        userStatusFilter === 'inactive' &&
        adminUser.isActive
      ) {
        return false
      }

      return true
    })
  }, [
    users,
    userSearch,
    roleFilter,
    userStatusFilter,
  ])

  function clearUserFilters() {
    setUserSearch('')
    setRoleFilter('')
    setUserStatusFilter('')
  }

  // =========================================================
  // INSTITUTION FILTERS
  // =========================================================

  const filteredInstitutions =
    useMemo(() => {
      const search =
        institutionSearch.trim().toLowerCase()

      return institutions.filter((institution) => {
        if (search) {
          const searchable = [
            institution.name,
            institution.code,
            institution.city,
            institution.state,
            institution.email,
            institution.phoneNumber,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (!searchable.includes(search)) {
            return false
          }
        }

        if (
          institutionStatusFilter === 'active' &&
          !institution.isActive
        ) {
          return false
        }

        if (
          institutionStatusFilter === 'inactive' &&
          institution.isActive
        ) {
          return false
        }

        return true
      })
    }, [
      institutions,
      institutionSearch,
      institutionStatusFilter,
    ])

  // =========================================================
  // PROGRAMME FILTERS
  // =========================================================

  const filteredProgrammes =
    useMemo(() => {
      const search =
        programmeSearch.trim().toLowerCase()

      return programmes.filter((programme) => {
        if (search) {
          const searchable = [
            programme.name,
            programme.code,
            programme.description,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (!searchable.includes(search)) {
            return false
          }
        }

        if (
          programmeStatusFilter === 'active' &&
          !programme.isActive
        ) {
          return false
        }

        if (
          programmeStatusFilter === 'inactive' &&
          programme.isActive
        ) {
          return false
        }

        return true
      })
    }, [
      programmes,
      programmeSearch,
      programmeStatusFilter,
    ])

  // =========================================================
  // SUBJECT FILTERS
  // =========================================================

  const filteredSubjects =
    useMemo(() => {
      const search =
        subjectSearch.trim().toLowerCase()

      return subjects.filter((subject) => {
        if (search) {
          const searchable = [
            subject.name,
            subject.code,
            subject.programmeName,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (!searchable.includes(search)) {
            return false
          }
        }

        if (
          subjectProgrammeFilter &&
          subject.programmeId !==
            subjectProgrammeFilter
        ) {
          return false
        }

        if (
          subjectStatusFilter === 'active' &&
          !subject.isActive
        ) {
          return false
        }

        if (
          subjectStatusFilter === 'inactive' &&
          subject.isActive
        ) {
          return false
        }

        return true
      })
    }, [
      subjects,
      subjectSearch,
      subjectProgrammeFilter,
      subjectStatusFilter,
    ])

  // =========================================================
  // TOPIC FILTERS
  // =========================================================

  const filteredTopics =
    useMemo(() => {
      const search =
        topicSearch.trim().toLowerCase()

      return topics.filter((topic) => {
        if (search) {
          const searchable = [
            topic.topicName,
            topic.topicCode,
            topic.subjectName,
            topic.subjectCode,
            topic.description,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (!searchable.includes(search)) {
            return false
          }
        }

        if (
          topicSubjectFilter &&
          topic.subjectId !== topicSubjectFilter
        ) {
          return false
        }

        if (
          topicStatusFilter === 'active' &&
          !topic.isActive
        ) {
          return false
        }

        if (
          topicStatusFilter === 'inactive' &&
          topic.isActive
        ) {
          return false
        }

        return true
      })
    }, [
      topics,
      topicSearch,
      topicSubjectFilter,
      topicStatusFilter,
    ])

  // =========================================================
  // STATISTICS
  // =========================================================

  const activeUserCount =
    users.filter((x) => x.isActive).length

  const inactiveUserCount =
    users.filter((x) => !x.isActive).length

  const passwordChangeCount =
    users.filter(
      (x) => x.mustChangePassword
    ).length

  const activeInstitutionCount =
    institutions.filter((x) => x.isActive).length

  const inactiveInstitutionCount =
    institutions.length -
    activeInstitutionCount

  const activeProgrammeCount =
    programmes.filter((x) => x.isActive).length

  const inactiveProgrammeCount =
    programmes.length -
    activeProgrammeCount

  const activeSubjectCount =
    subjects.filter((x) => x.isActive).length

  const inactiveSubjectCount =
    subjects.length -
    activeSubjectCount

  const activeTopicCount =
    topics.filter((x) => x.isActive).length

  const inactiveTopicCount =
    topics.length -
    activeTopicCount

  // =========================================================
  // ROLE HELPERS
  // =========================================================

  function toggleRole(roleId) {
    setUserForm((current) => {
      const selected =
        current.roleIds.includes(roleId)

      return {
        ...current,

        roleIds: selected
          ? current.roleIds.filter(
              (id) => id !== roleId
            )
          : [
              ...current.roleIds,
              roleId,
            ],
      }
    })
  }

  // =========================================================
  // ADMINISTRATOR MODALS
  // =========================================================

  function openCreateUserModal() {
    setEditingUser(null)
    setUserForm(createEmptyUserForm())

    setError('')
    setMessage('')

    setShowUserModal(true)
  }

  function openEditUserModal(adminUser) {
    const selectedRoleIds =
      roles
        .filter((role) =>
          adminUser.roles?.includes(role.name)
        )
        .map((role) => role.id)

    setEditingUser(adminUser)

    setUserForm({
      fullName: adminUser.fullName || '',
      username: adminUser.username || '',
      password: '',
      roleIds: selectedRoleIds,
    })

    setError('')
    setMessage('')

    setShowUserModal(true)
  }

  function closeUserModal() {
    if (saving) {
      return
    }

    setShowUserModal(false)
    setEditingUser(null)
    setUserForm(createEmptyUserForm())
  }

  function validateUser() {
    if (
      !editingUser &&
      !userForm.fullName.trim()
    ) {
      return 'Full name is required.'
    }

    if (
      !editingUser &&
      !userForm.username.trim()
    ) {
      return 'Username is required.'
    }

    if (
      !editingUser &&
      userForm.password.length < 8
    ) {
      return 'Password must contain at least 8 characters.'
    }

    if (userForm.roleIds.length === 0) {
      return 'Select at least one administrative role.'
    }

    return null
  }

  async function saveUser(event) {
    event.preventDefault()

    const validationError =
      validateUser()

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url = editingUser
        ? `/api/administration/users/${editingUser.id}/roles`
        : '/api/administration/users'

      const payload = editingUser
        ? {
            roleIds:
              userForm.roleIds,
          }
        : {
            fullName:
              userForm.fullName.trim(),

            username:
              userForm.username.trim(),

            password:
              userForm.password,

            roleIds:
              userForm.roleIds,
          }

      const response =
        await fetch(url, {
          method:
            editingUser
              ? 'PUT'
              : 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify(payload),
        })

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save administrative user.'
          )
        )
      }

      const wasEditing =
        Boolean(editingUser)

      closeUserModal()

      setMessage(
        wasEditing
          ? 'Administrator roles updated successfully.'
          : 'Administrative user created successfully.'
      )

      await loadUsers()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeUserStatus(adminUser) {
    const newStatus =
      !adminUser.isActive

    if (
      !window.confirm(
        `${newStatus ? 'Activate' : 'Deactivate'} ${adminUser.fullName}?`
      )
    ) {
      return
    }

    setChangingId(adminUser.id)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/administration/users/${adminUser.id}/status`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                isActive:
                  newStatus,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change administrator status.'
          )
        )
      }

      setMessage(
        `${adminUser.fullName} ${
          newStatus
            ? 'activated'
            : 'deactivated'
        } successfully.`
      )

      await loadUsers()
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingId(null)
    }
  }

  // =========================================================
  // PASSWORD RESET
  // =========================================================

  function openPasswordModal(adminUser) {
    setPasswordUser(adminUser)
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setMessage('')
    setShowPasswordModal(true)
  }

  function closePasswordModal() {
    if (saving) {
      return
    }

    setShowPasswordModal(false)
    setPasswordUser(null)
    setNewPassword('')
    setConfirmPassword('')
  }

  async function resetPassword(event) {
    event.preventDefault()

    if (!passwordUser?.id) {
      return
    }

    if (newPassword.length < 8) {
      setError(
        'New password must contain at least 8 characters.'
      )
      return
    }

    if (
      newPassword !== confirmPassword
    ) {
      setError(
        'The password confirmation does not match.'
      )
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/administration/users/${passwordUser.id}/password`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                password:
                  newPassword,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to reset password.'
          )
        )
      }

      const name =
        passwordUser.fullName

      setShowPasswordModal(false)
      setPasswordUser(null)
      setNewPassword('')
      setConfirmPassword('')

      setMessage(
        `Password for ${name} reset successfully.`
      )

      await loadUsers()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // INSTITUTION MODAL
  // =========================================================

  function openCreateInstitutionModal() {
    setEditingInstitution(null)

    setInstitutionForm(
      createEmptyInstitutionForm()
    )

    setError('')
    setMessage('')

    setShowInstitutionModal(true)
  }

  function openEditInstitutionModal(
    institution
  ) {
    setEditingInstitution(
      institution
    )

    setInstitutionForm({
      name:
        institution.name || '',

      code:
        institution.code || '',

      address:
        institution.address || '',

      city:
        institution.city || '',

      state:
        institution.state || '',

      phoneNumber:
        institution.phoneNumber || '',

      email:
        institution.email || '',

      isActive:
        institution.isActive !== false,
    })

    setError('')
    setMessage('')

    setShowInstitutionModal(true)
  }

  function closeInstitutionModal() {
    if (saving) {
      return
    }

    setShowInstitutionModal(false)
    setEditingInstitution(null)

    setInstitutionForm(
      createEmptyInstitutionForm()
    )
  }

  function validateInstitution() {
    if (!institutionForm.name.trim()) {
      return 'Institution name is required.'
    }

    if (!institutionForm.code.trim()) {
      return 'Institution code is required.'
    }

    return null
  }

  async function saveInstitution(event) {
    event.preventDefault()

    const validationError =
      validateInstitution()

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url =
        editingInstitution
          ? `/api/institutions/${editingInstitution.id}`
          : '/api/institutions'

      const response =
        await fetch(url, {
          method:
            editingInstitution
              ? 'PUT'
              : 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              name:
                institutionForm.name.trim(),

              code:
                institutionForm.code
                  .trim()
                  .toUpperCase(),

              address:
                institutionForm.address.trim() ||
                null,

              city:
                institutionForm.city.trim() ||
                null,

              state:
                institutionForm.state.trim() ||
                null,

              phoneNumber:
                institutionForm.phoneNumber.trim() ||
                null,

              email:
                institutionForm.email.trim() ||
                null,

              isActive:
                institutionForm.isActive,
            }),
        })

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save institution.'
          )
        )
      }

      const wasEditing =
        Boolean(editingInstitution)

      closeInstitutionModal()

      setMessage(
        wasEditing
          ? 'Institution updated successfully.'
          : 'Institution created successfully.'
      )

      await loadInstitutions()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeInstitutionStatus(
    institution
  ) {
    const newStatus =
      !institution.isActive

    if (
      !window.confirm(
        `${
          newStatus
            ? 'Activate'
            : 'Deactivate'
        } ${institution.name}?`
      )
    ) {
      return
    }

    setChangingId(institution.id)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/institutions/${institution.id}/status`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                isActive:
                  newStatus,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change institution status.'
          )
        )
      }

      setMessage(
        `${institution.name} ${
          newStatus
            ? 'activated'
            : 'deactivated'
        } successfully.`
      )

      await loadInstitutions()
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingId(null)
    }
  }

  // =========================================================
  // PROGRAMME MODAL
  // =========================================================

  function openCreateProgrammeModal() {
    setEditingProgramme(null)

    setProgrammeForm(
      createEmptyProgrammeForm()
    )

    setError('')
    setMessage('')

    setShowProgrammeModal(true)
  }

  function openEditProgrammeModal(
    programme
  ) {
    setEditingProgramme(
      programme
    )

    setProgrammeForm({
      name:
        programme.name || '',

      code:
        programme.code || '',

      durationMonths:
        programme.durationMonths == null
          ? ''
          : String(
              programme.durationMonths
            ),

      description:
        programme.description || '',

      isActive:
        programme.isActive !== false,
    })

    setError('')
    setMessage('')

    setShowProgrammeModal(true)
  }

  function closeProgrammeModal() {
    if (saving) {
      return
    }

    setShowProgrammeModal(false)
    setEditingProgramme(null)

    setProgrammeForm(
      createEmptyProgrammeForm()
    )
  }

  function validateProgramme() {
    if (!programmeForm.name.trim()) {
      return 'Programme name is required.'
    }

    if (!programmeForm.code.trim()) {
      return 'Programme code is required.'
    }

    if (
      programmeForm.durationMonths !== ''
    ) {
      const duration =
        Number(programmeForm.durationMonths)

      if (
        !Number.isInteger(duration) ||
        duration <= 0
      ) {
        return 'Programme duration must be a positive whole number.'
      }
    }

    return null
  }

  async function saveProgramme(event) {
    event.preventDefault()

    const validationError =
      validateProgramme()

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url =
        editingProgramme
          ? `/api/programmes/${editingProgramme.id}`
          : '/api/programmes'

      const response =
        await fetch(url, {
          method:
            editingProgramme
              ? 'PUT'
              : 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              name:
                programmeForm.name.trim(),

              code:
                programmeForm.code
                  .trim()
                  .toUpperCase(),

              durationMonths:
                programmeForm.durationMonths === ''
                  ? null
                  : Number(
                      programmeForm.durationMonths
                    ),

              description:
                programmeForm.description.trim() ||
                null,

              isActive:
                programmeForm.isActive,
            }),
        })

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save programme.'
          )
        )
      }

      const wasEditing =
        Boolean(editingProgramme)

      closeProgrammeModal()

      setMessage(
        wasEditing
          ? 'Programme updated successfully.'
          : 'Programme created successfully.'
      )

      await Promise.all([
        loadProgrammes(),
        loadSubjects(),
      ])
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeProgrammeStatus(
    programme
  ) {
    const newStatus =
      !programme.isActive

    if (
      !window.confirm(
        `${
          newStatus
            ? 'Activate'
            : 'Deactivate'
        } ${programme.name}?`
      )
    ) {
      return
    }

    setChangingId(programme.id)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/programmes/${programme.id}/status`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                isActive:
                  newStatus,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change programme status.'
          )
        )
      }

      setMessage(
        `${programme.name} ${
          newStatus
            ? 'activated'
            : 'deactivated'
        } successfully.`
      )

      await loadProgrammes()
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingId(null)
    }
  }

  // =========================================================
  // SUBJECT MODAL
  // =========================================================

  function openCreateSubjectModal() {
    setEditingSubject(null)

    setSubjectForm(
      createEmptySubjectForm()
    )

    setError('')
    setMessage('')

    setShowSubjectModal(true)
  }

  function openEditSubjectModal(subject) {
    setEditingSubject(subject)

    setSubjectForm({
      programmeId:
        subject.programmeId || '',

      name:
        subject.name || '',

      code:
        subject.code || '',

      passMarkPercentage:
        String(
          subject.passMarkPercentage ??
            50
        ),

      maximumScore:
        String(
          subject.maximumScore ??
            100
        ),

      isActive:
        subject.isActive !== false,
    })

    setError('')
    setMessage('')

    setShowSubjectModal(true)
  }

  function closeSubjectModal() {
    if (saving) {
      return
    }

    setShowSubjectModal(false)
    setEditingSubject(null)

    setSubjectForm(
      createEmptySubjectForm()
    )
  }

  function validateSubject() {
    if (!subjectForm.programmeId) {
      return 'Select a programme.'
    }

    if (!subjectForm.name.trim()) {
      return 'Course name is required.'
    }

    if (!subjectForm.code.trim()) {
      return 'Course code is required.'
    }

    const passMark =
      Number(
        subjectForm.passMarkPercentage
      )

    if (
      Number.isNaN(passMark) ||
      passMark < 0 ||
      passMark > 100
    ) {
      return 'Pass mark percentage must be between 0 and 100.'
    }

    const maximumScore =
      Number(
        subjectForm.maximumScore
      )

    if (
      Number.isNaN(maximumScore) ||
      maximumScore <= 0
    ) {
      return 'Maximum score must be greater than zero.'
    }

    return null
  }

  async function saveSubject(event) {
    event.preventDefault()

    const validationError =
      validateSubject()

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url =
        editingSubject
          ? `/api/subjects/${editingSubject.id}`
          : '/api/subjects'

      const response =
        await fetch(url, {
          method:
            editingSubject
              ? 'PUT'
              : 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              programmeId:
                subjectForm.programmeId,

              name:
                subjectForm.name.trim(),

              code:
                subjectForm.code
                  .trim()
                  .toUpperCase(),

              passMarkPercentage:
                Number(
                  subjectForm.passMarkPercentage
                ),

              maximumScore:
                Number(
                  subjectForm.maximumScore
                ),

              isActive:
                subjectForm.isActive,
            }),
        })

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save course.'
          )
        )
      }

      const wasEditing =
        Boolean(editingSubject)

      closeSubjectModal()

      setMessage(
        wasEditing
          ? 'Course updated successfully.'
          : 'Course created successfully.'
      )

      await Promise.all([
        loadSubjects(),
        loadTopics(),
      ])
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeSubjectStatus(
    subject
  ) {
    const newStatus =
      !subject.isActive

    if (
      !window.confirm(
        `${
          newStatus
            ? 'Activate'
            : 'Deactivate'
        } ${subject.name}?`
      )
    ) {
      return
    }

    setChangingId(subject.id)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/subjects/${subject.id}/status`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                isActive:
                  newStatus,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change subject status.'
          )
        )
      }

      setMessage(
        `${subject.name} ${
          newStatus
            ? 'activated'
            : 'deactivated'
        } successfully.`
      )

      await loadSubjects()
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingId(null)
    }
  }

  // =========================================================
  // TOPIC MODAL
  // =========================================================

  function openCreateTopicModal() {
    setEditingTopic(null)

    setTopicForm(
      createEmptyTopicForm()
    )

    setError('')
    setMessage('')

    setShowTopicModal(true)
  }

  function openEditTopicModal(topic) {
    setEditingTopic(topic)

    setTopicForm({
      subjectId:
        topic.subjectId || '',

      topicName:
        topic.topicName || '',

      topicCode:
        topic.topicCode || '',

      description:
        topic.description || '',

      displayOrder:
        String(
          topic.displayOrder ??
            0
        ),

      isActive:
        topic.isActive !== false,
    })

    setError('')
    setMessage('')

    setShowTopicModal(true)
  }

  function closeTopicModal() {
    if (saving) {
      return
    }

    setShowTopicModal(false)
    setEditingTopic(null)

    setTopicForm(
      createEmptyTopicForm()
    )
  }

  function validateTopic() {
    if (!topicForm.subjectId) {
      return 'Select a subject.'
    }

    if (!topicForm.topicName.trim()) {
      return 'Topic name is required.'
    }

    if (!topicForm.topicCode.trim()) {
      return 'Topic code is required.'
    }

    const order =
      Number(topicForm.displayOrder)

    if (
      !Number.isInteger(order) ||
      order < 0
    ) {
      return 'Display order must be zero or a positive whole number.'
    }

    return null
  }

  async function saveTopic(event) {
    event.preventDefault()

    const validationError =
      validateTopic()

    if (validationError) {
      setError(validationError)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url =
        editingTopic
          ? `/api/topics/${editingTopic.id}`
          : '/api/topics'

      const response =
        await fetch(url, {
          method:
            editingTopic
              ? 'PUT'
              : 'POST',

          headers:
            getHeaders(true),

          body:
            JSON.stringify({
              subjectId:
                topicForm.subjectId,

              topicName:
                topicForm.topicName.trim(),

              topicCode:
                topicForm.topicCode
                  .trim()
                  .toUpperCase(),

              description:
                topicForm.description.trim() ||
                null,

              displayOrder:
                Number(
                  topicForm.displayOrder
                ),

              isActive:
                topicForm.isActive,
            }),
        })

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to save topic.'
          )
        )
      }

      const wasEditing =
        Boolean(editingTopic)

      closeTopicModal()

      setMessage(
        wasEditing
          ? 'Topic updated successfully.'
          : 'Topic created successfully.'
      )

      await loadTopics()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeTopicStatus(topic) {
    const newStatus =
      !topic.isActive

    if (
      !window.confirm(
        `${
          newStatus
            ? 'Activate'
            : 'Deactivate'
        } ${topic.topicName}?`
      )
    ) {
      return
    }

    setChangingId(topic.id)
    setError('')
    setMessage('')

    try {
      const response =
        await fetch(
          `/api/topics/${topic.id}/status`,
          {
            method: 'PATCH',

            headers:
              getHeaders(true),

            body:
              JSON.stringify({
                isActive:
                  newStatus,
              }),
          }
        )

      const data =
        await readResponse(response)

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            'Unable to change topic status.'
          )
        )
      }

      setMessage(
        `${topic.topicName} ${
          newStatus
            ? 'activated'
            : 'deactivated'
        } successfully.`
      )

      await loadTopics()
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingId(null)
    }
  }

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  function getInitials(name) {
    if (!name) {
      return 'AD'
    }

    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(
        (part) =>
          part[0]?.toUpperCase()
      )
      .join('')
  }

  function formatDate(value) {
    if (!value) {
      return 'Never'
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

  function formatRole(role) {
    const names = {
      SuperAdministrator:
        'Super Administrator',

      CentreAdministrator:
        'Centre Administrator',

      QuestionManager:
        'Question Manager',

      Moderator:
        'Moderator',

      Invigilator:
        'Invigilator',

      Auditor:
        'Auditor',

      EligibilityOfficer:
        'Eligibility Officer',

      Examiner:
        'Examiner',
    }

    return names[role] || role
  }

  // =========================================================
  // COMMON UI HELPERS
  // =========================================================

  function StatusBadge({ active }) {
    return (
      <span
        className={
          active
            ? 'session-status submitted'
            : 'session-status expired'
        }
      >
        {active
          ? 'Active'
          : 'Inactive'}
      </span>
    )
  }

  function StatusAction({
    active,
    busy,
    onClick,
  }) {
    return (
      <button
        type="button"
        className={
          active
            ? 'question-action-button danger'
            : 'question-action-button approve'
        }
        onClick={onClick}
        disabled={busy}
      >
        {busy
          ? 'Working...'
          : active
            ? 'Deactivate'
            : 'Activate'}
      </button>
    )
  }

  // =========================================================
  // ADMINISTRATORS VIEW
  // =========================================================

  function AdministratorsView() {
    return (
      <>
        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ♙
            </div>

            <div>
              <span>
                Administrators
              </span>

              <strong>
                {users.length}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon green">
              ✓
            </div>

            <div>
              <span>
                Active
              </span>

              <strong>
                {activeUserCount}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Inactive
              </span>

              <strong>
                {inactiveUserCount}
              </strong>
            </div>
          </article>

        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Administrator Directory
              </span>

              <h2>
                System administrators
              </h2>
            </div>

            <button
              type="button"
              className="primary-button compact"
              onClick={
                openCreateUserModal
              }
            >
              + Create Administrator
            </button>
          </div>

          <div className="question-filters">
            <input
              type="search"
              className="question-filter-select"
              value={userSearch}
              onChange={(event) =>
                setUserSearch(
                  event.target.value
                )
              }
              placeholder="Search administrators..."
            />

            <select
              className="question-filter-select"
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All roles
              </option>

              {roles.map((role) => (
                <option
                  key={role.id}
                  value={role.name}
                >
                  {formatRole(
                    role.name
                  )}
                </option>
              ))}
            </select>

            <select
              className="question-filter-select"
              value={
                userStatusFilter
              }
              onChange={(event) =>
                setUserStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>

            <button
              type="button"
              className="question-clear-filters"
              onClick={
                clearUserFilters
              }
            >
              Clear filters
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              Loading administrators...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state">
              <h3>
                No administrators found
              </h3>
            </div>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>
                      Administrator
                    </th>
                    <th>
                      Username
                    </th>
                    <th>
                      Roles
                    </th>
                    <th>
                      Status
                    </th>

                    <th>
                      Last Login
                    </th>
                    <th>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map(
                    (adminUser) => {
                      const busy =
                        changingId ===
                        adminUser.id

                      return (
                        <tr
                          key={
                            adminUser.id
                          }
                        >
                          <td>
                            <div className="candidate-cell">
                              <div className="candidate-avatar">
                                {getInitials(
                                  adminUser.fullName
                                )}
                              </div>

                              <strong>
                                {
                                  adminUser.fullName
                                }
                              </strong>
                            </div>
                          </td>

                          <td>
                            {
                              adminUser.username
                            }
                          </td>

                          <td>
                            <div className="admin-role-list">
                              {adminUser.roles?.map(
                                (role) => (
                                  <span
                                    className="admin-role-badge"
                                    key={role}
                                  >
                                    {formatRole(
                                      role
                                    )}
                                  </span>
                                )
                              )}
                            </div>
                          </td>

                          <td>
                            <StatusBadge
                              active={
                                adminUser.isActive
                              }
                            />
                          </td>


                          <td>
                            {formatDate(
                              adminUser.lastLoginAtUtc
                            )}
                          </td>

                          <td>
                            <div className="question-actions">
                              <button
                                type="button"
                                className="question-action-button"
                                onClick={() =>
                                  openEditUserModal(
                                    adminUser
                                  )
                                }
                              >
                                Roles
                              </button>

                              <button
                                type="button"
                                className="question-action-button"
                                onClick={() =>
                                  openPasswordModal(
                                    adminUser
                                  )
                                }
                              >
                                Password
                              </button>

                              <StatusAction
                                active={
                                  adminUser.isActive
                                }
                                busy={busy}
                                onClick={() =>
                                  changeUserStatus(
                                    adminUser
                                  )
                                }
                              />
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
      </>
    )
  }

  // =========================================================
  // INSTITUTIONS VIEW
  // =========================================================

  function InstitutionsView() {
    return (
      <>
        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ◫
            </div>

            <div>
              <span>
                Institutions
              </span>

              <strong>
                {institutions.length}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon green">
              ✓
            </div>

            <div>
              <span>
                Active
              </span>

              <strong>
                {activeInstitutionCount}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Inactive
              </span>

              <strong>
                {inactiveInstitutionCount}
              </strong>
            </div>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Academic Setup
              </span>

              <h2>
                Institutions
              </h2>
            </div>

            {canManageAcademicSetup && (
              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateInstitutionModal
                }
              >
                + Create Institution
              </button>
            )}
          </div>

          <div className="question-filters">
            <input
              type="search"
              className="question-filter-select"
              placeholder="Search institutions..."
              value={
                institutionSearch
              }
              onChange={(event) =>
                setInstitutionSearch(
                  event.target.value
                )
              }
            />

            <select
              className="question-filter-select"
              value={
                institutionStatusFilter
              }
              onChange={(event) =>
                setInstitutionStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>

            <button
              type="button"
              className="question-clear-filters"
              onClick={() => {
                setInstitutionSearch('')
                setInstitutionStatusFilter('')
              }}
            >
              Clear filters
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              Loading institutions...
            </div>
          ) : filteredInstitutions.length === 0 ? (
            <div className="empty-state">
              <h3>
                No institutions found
              </h3>
            </div>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>
                      Institution
                    </th>

                    <th>
                      Code
                    </th>

                    <th>
                      Location
                    </th>

                    <th>
                      Contact
                    </th>

                    <th>
                      Status
                    </th>

                    <th>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInstitutions.map(
                    (institution) => (
                      <tr
                        key={
                          institution.id
                        }
                      >
                        <td>
                          <strong>
                            {
                              institution.name
                            }
                          </strong>

                          <span className="table-subtext">
                            {institution.address ||
                              'No address'}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              institution.code
                            }
                          </strong>
                        </td>

                        <td>
                          {[
                            institution.city,
                            institution.state,
                          ]
                            .filter(Boolean)
                            .join(', ') ||
                            '—'}
                        </td>

                        <td>
                          {institution.phoneNumber ||
                            institution.email ||
                            '—'}
                        </td>

                        <td>
                          <StatusBadge
                            active={
                              institution.isActive
                            }
                          />
                        </td>

                        <td>
                          {canManageAcademicSetup ? (
                            <div className="question-actions">
                              <button
                                type="button"
                                className="question-action-button"
                                onClick={() =>
                                  openEditInstitutionModal(
                                    institution
                                  )
                                }
                              >
                                Edit
                              </button>

                              <StatusAction
                                active={
                                  institution.isActive
                                }
                                busy={
                                  changingId ===
                                  institution.id
                                }
                                onClick={() =>
                                  changeInstitutionStatus(
                                    institution
                                  )
                                }
                              />
                            </div>
                          ) : (
                            'View only'
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  // =========================================================
  // PROGRAMMES VIEW
  // =========================================================

  function ProgrammesView() {
    return (
      <>
        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ▤
            </div>

            <div>
              <span>
                Programmes
              </span>

              <strong>
                {programmes.length}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon green">
              ✓
            </div>

            <div>
              <span>
                Active
              </span>

              <strong>
                {activeProgrammeCount}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Inactive
              </span>

              <strong>
                {inactiveProgrammeCount}
              </strong>
            </div>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Academic Setup
              </span>

              <h2>
                Programmes
              </h2>
            </div>

            {canManageAcademicSetup && (
              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateProgrammeModal
                }
              >
                + Create Programme
              </button>
            )}
          </div>

          <div className="question-filters">
            <input
              type="search"
              className="question-filter-select"
              placeholder="Search programmes..."
              value={
                programmeSearch
              }
              onChange={(event) =>
                setProgrammeSearch(
                  event.target.value
                )
              }
            />

            <select
              className="question-filter-select"
              value={
                programmeStatusFilter
              }
              onChange={(event) =>
                setProgrammeStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>

            <button
              type="button"
              className="question-clear-filters"
              onClick={() => {
                setProgrammeSearch('')
                setProgrammeStatusFilter('')
              }}
            >
              Clear filters
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              Loading programmes...
            </div>
          ) : filteredProgrammes.length === 0 ? (
            <div className="empty-state">
              <h3>
                No programmes found
              </h3>
            </div>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>
                      Programme
                    </th>

                    <th>
                      Code
                    </th>

                    <th>
                      Duration
                    </th>

                    <th>
                      Courses
                    </th>

                    <th>
                      Status
                    </th>

                    <th>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProgrammes.map(
                    (programme) => (
                      <tr
                        key={
                          programme.id
                        }
                      >
                        <td>
                          <strong>
                            {
                              programme.name
                            }
                          </strong>

                          <span className="table-subtext">
                            {programme.description ||
                              'No description'}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              programme.code
                            }
                          </strong>
                        </td>

                        <td>
                          {programme.durationMonths
                            ? `${programme.durationMonths} months`
                            : '—'}
                        </td>

                        <td>
                          {
                            programme.subjectCount ??
                            subjects.filter(
                              (x) =>
                                x.programmeId ===
                                programme.id
                            ).length
                          }
                        </td>

                        <td>
                          <StatusBadge
                            active={
                              programme.isActive
                            }
                          />
                        </td>

                        <td>
                          {canManageAcademicSetup ? (
                            <div className="question-actions">
                              <button
                                type="button"
                                className="question-action-button"
                                onClick={() =>
                                  openEditProgrammeModal(
                                    programme
                                  )
                                }
                              >
                                Edit
                              </button>

                              <StatusAction
                                active={
                                  programme.isActive
                                }
                                busy={
                                  changingId ===
                                  programme.id
                                }
                                onClick={() =>
                                  changeProgrammeStatus(
                                    programme
                                  )
                                }
                              />
                            </div>
                          ) : (
                            'View only'
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  // =========================================================
  // SUBJECTS VIEW
  // =========================================================

  function SubjectsView() {
    return (
      <>
        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ▤
            </div>

            <div>
              <span>
                Courses
              </span>

              <strong>
                {subjects.length}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon green">
              ✓
            </div>

            <div>
              <span>
                Active
              </span>

              <strong>
                {activeSubjectCount}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Inactive
              </span>

              <strong>
                {inactiveSubjectCount}
              </strong>
            </div>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Academic Setup
              </span>

              <h2>
                Courses
              </h2>
            </div>

            {canManageAcademicSetup && (
              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateSubjectModal
                }
              >
                + Create Course
              </button>
            )}
          </div>

          <div className="question-filters">
            <input
              type="search"
              className="question-filter-select"
              placeholder="Search courses..."
              value={subjectSearch}
              onChange={(event) =>
                setSubjectSearch(
                  event.target.value
                )
              }
            />

            <select
              value={
                subjectProgrammeFilter
              }
              onChange={(event) =>
                setSubjectProgrammeFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All programmes
              </option>

              {programmes.map(
                (programme) => (
                  <option
                    key={programme.id}
                    value={programme.id}
                  >
                    {programme.name}
                  </option>
                )
              )}
            </select>

            <select
              value={
                subjectStatusFilter
              }
              onChange={(event) =>
                setSubjectStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="empty-state">
              No courses found.
            </div>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>
                      Course
                    </th>
                    <th>
                      Code
                    </th>
                    <th>
                      Programme
                    </th>
                    <th>
                      Pass Mark
                    </th>
                    <th>
                      Maximum Score
                    </th>
                    <th>
                      Status
                    </th>
                    <th>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSubjects.map(
                    (subject) => (
                      <tr
                        key={subject.id}
                      >
                        <td>
                          {
                            subject.name
                          }
                        </td>

                        <td>
                          <strong>
                            {
                              subject.code
                            }
                          </strong>
                        </td>

                        <td>
                          {
                            subject.programmeName
                          }
                        </td>

                        <td>
                          {
                            subject.passMarkPercentage
                          }
                          %
                        </td>

                        <td>
                          {
                            subject.maximumScore
                          }
                        </td>

                        <td>
                          <StatusBadge
                            active={
                              subject.isActive
                            }
                          />
                        </td>

                        <td>
                          <div className="question-actions">
                            <button
                              type="button"
                              className="question-action-button"
                              onClick={() =>
                                openEditSubjectModal(
                                  subject
                                )
                              }
                            >
                              Edit
                            </button>

                            <StatusAction
                              active={
                                subject.isActive
                              }
                              busy={
                                changingId ===
                                subject.id
                              }
                              onClick={() =>
                                changeSubjectStatus(
                                  subject
                                )
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  // =========================================================
  // TOPICS VIEW
  // =========================================================

  function TopicsView() {
    return (
      <>
        <section className="admin-stats-grid">
          <article className="admin-stat-card">
            <div className="stat-icon blue">
              ◫
            </div>

            <div>
              <span>
                Topics
              </span>

              <strong>
                {topics.length}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon green">
              ✓
            </div>

            <div>
              <span>
                Active
              </span>

              <strong>
                {activeTopicCount}
              </strong>
            </div>
          </article>

          <article className="admin-stat-card">
            <div className="stat-icon red">
              !
            </div>

            <div>
              <span>
                Inactive
              </span>

              <strong>
                {inactiveTopicCount}
              </strong>
            </div>
          </article>
        </section>

        <section className="admin-section-card">
          <div className="admin-section-heading">
            <div>
              <span className="eyebrow">
                Academic Setup
              </span>

              <h2>
                Subject Topics
              </h2>
            </div>

            {canManageAcademicSetup && (
              <button
                type="button"
                className="primary-button compact"
                onClick={
                  openCreateTopicModal
                }
              >
                + Create Topic
              </button>
            )}
          </div>

          <div className="question-filters">
            <input
              type="search"
              className="question-filter-select"
              placeholder="Search topics..."
              value={topicSearch}
              onChange={(event) =>
                setTopicSearch(
                  event.target.value
                )
              }
            />

            <select
              value={
                topicSubjectFilter
              }
              onChange={(event) =>
                setTopicSubjectFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All subjects
              </option>

              {subjects.map(
                (subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                  >
                    {subject.name} (
                    {subject.code})
                  </option>
                )
              )}
            </select>

            <select
              value={
                topicStatusFilter
              }
              onChange={(event) =>
                setTopicStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="empty-state">
              No topics found.
            </div>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>
                      Topic
                    </th>
                    <th>
                      Code
                    </th>
                    <th>
                      Course
                    </th>
                    <th>
                      Order
                    </th>
                    <th>
                      Questions
                    </th>
                    <th>
                      Status
                    </th>
                    <th>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTopics.map(
                    (topic) => (
                      <tr
                        key={topic.id}
                      >
                        <td>
                          <strong>
                            {
                              topic.topicName
                            }
                          </strong>

                          <span className="table-subtext">
                            {topic.description ||
                              'No description'}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {
                              topic.topicCode
                            }
                          </strong>
                        </td>

                        <td>
                          {
                            topic.subjectName
                          }
                        </td>

                        <td>
                          {
                            topic.displayOrder
                          }
                        </td>

                        <td>
                          {
                            topic.questionCount ??
                            0
                          }
                        </td>

                        <td>
                          <StatusBadge
                            active={
                              topic.isActive
                            }
                          />
                        </td>

                        <td>
                          <div className="question-actions">
                            <button
                              type="button"
                              className="question-action-button"
                              onClick={() =>
                                openEditTopicModal(
                                  topic
                                )
                              }
                            >
                              Edit
                            </button>

                            <StatusAction
                              active={
                                topic.isActive
                              }
                              busy={
                                changingId ===
                                topic.id
                              }
                              onClick={() =>
                                changeTopicStatus(
                                  topic
                                )
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    )
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="administration-page">
      <section className="questions-hero">
        <div>
          <span className="eyebrow">
            System Administration
          </span>

          <h1>
            Administration
          </h1>

          <p>
            Manage system users and the
            academic reference data used
            throughout ExamGuru.
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={
            loadInitialData
          }
          disabled={loading}
        >
          {loading
            ? 'Refreshing...'
            : 'Refresh'}
        </button>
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
          ADMINISTRATION TABS
          ===================================================== */}

      <div className="dashboard-tabs">
        {isSuperAdministrator && <button type="button" className={activeTab === 'branding' ? 'dashboard-tab active' : 'dashboard-tab'} onClick={() => changeTab('branding')}>Institution branding</button>}
        {isSuperAdministrator && (
          <button
            type="button"
            className={
              activeTab ===
              'administrators'
                ? 'dashboard-tab active'
                : 'dashboard-tab'
            }
            onClick={() =>
              changeTab(
                'administrators'
              )
            }
          >
            Administrators
          </button>
        )}

        <button
          type="button"
          className={
            activeTab ===
            'institutions'
              ? 'dashboard-tab active'
              : 'dashboard-tab'
          }
          onClick={() =>
            changeTab(
              'institutions'
            )
          }
        >
          Institutions
        </button>

        <button
          type="button"
          className={
            activeTab ===
            'programmes'
              ? 'dashboard-tab active'
              : 'dashboard-tab'
          }
          onClick={() =>
            changeTab(
              'programmes'
            )
          }
        >
          Programmes
        </button>

        <button
          type="button"
          className={
            activeTab ===
            'subjects'
              ? 'dashboard-tab active'
              : 'dashboard-tab'
          }
          onClick={() =>
            changeTab(
              'subjects'
            )
          }
        >
          Courses
        </button>

      </div>

      {activeTab === 'branding' && isSuperAdministrator && <BrandingSettings token={token} />}

      {activeTab ===
        'administrators' &&
        isSuperAdministrator && (
          <AdministratorsView />
        )}

      {activeTab ===
        'institutions' && (
          <InstitutionsView />
        )}

      {activeTab ===
        'programmes' && (
          <ProgrammesView />
        )}

      {activeTab ===
        'subjects' && (
          <SubjectsView />
        )}


      {/* =====================================================
          ADMINISTRATOR MODAL
          ===================================================== */}

      {showUserModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Administrator
                </span>

                <h2>
                  {editingUser
                    ? 'Update Roles'
                    : 'Create Administrator'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeUserModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveUser
              }
            >
              {!editingUser && (
                <div className="question-form-grid">
                  <div>
                    <label>
                      Full Name *
                    </label>

                    <input
                      name="fullName"
                      value={
                        userForm.fullName
                      }
                      onChange={
                        updateUserForm
                      }
                      required
                    />
                  </div>

                  <div>
                    <label>
                      Username *
                    </label>

                    <input
                      name="username"
                      value={
                        userForm.username
                      }
                      onChange={
                        updateUserForm
                      }
                      required
                    />
                  </div>

                  <div>
                    <label>
                      Password *
                    </label>

                    <input
                      type="password"
                      name="password"
                      value={
                        userForm.password
                      }
                      onChange={
                        updateUserForm
                      }
                      minLength="8"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="question-full-field">
                <label>
                  Administrative Roles *
                </label>

                <div className="administration-role-selector">
                  {roles.map(
                    (role) => (
                      <label
                        className="administration-role-option"
                        key={role.id}
                      >
                        <input
                          type="checkbox"
                          checked={
                            userForm.roleIds.includes(
                              role.id
                            )
                          }
                          onChange={() =>
                            toggleRole(
                              role.id
                            )
                          }
                        />

                        <span>
                          <strong>
                            {formatRole(
                              role.name
                            )}
                          </strong>

                          <small>
                            {role.description ||
                              'Administrative role'}
                          </small>
                        </span>
                      </label>
                    )
                  )}
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeUserModal
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingUser
                      ? 'Update Roles'
                      : 'Create Administrator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          PASSWORD RESET MODAL
          ===================================================== */}

      {showPasswordModal &&
        passwordUser && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-heading">
                <div>
                  <span className="eyebrow">
                    Account Security
                  </span>

                  <h2>
                    Reset Password
                  </h2>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={
                    closePasswordModal
                  }
                >
                  ×
                </button>
              </div>

              <form
                onSubmit={
                  resetPassword
                }
              >
                <label>
                  New Password
                </label>

                <input
                  type="password"
                  value={
                    newPassword
                  }
                  onChange={(event) =>
                    setNewPassword(
                      event.target.value
                    )
                  }
                  minLength="8"
                  required
                />

                <label>
                  Confirm Password
                </label>

                <input
                  type="password"
                  value={
                    confirmPassword
                  }
                  onChange={(event) =>
                    setConfirmPassword(
                      event.target.value
                    )
                  }
                  minLength="8"
                  required
                />

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={
                      closePasswordModal
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button compact"
                    disabled={saving}
                  >
                    {saving
                      ? 'Resetting...'
                      : 'Reset Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* =====================================================
          INSTITUTION MODAL
          ===================================================== */}

      {showInstitutionModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Academic Setup
                </span>

                <h2>
                  {editingInstitution
                    ? 'Edit Institution'
                    : 'Create Institution'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeInstitutionModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveInstitution
              }
            >
              <div className="question-form-grid">
                <div>
                  <label>
                    Institution Name *
                  </label>

                  <input
                    name="name"
                    value={
                      institutionForm.name
                    }
                    onChange={
                      updateInstitutionForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Institution Code *
                  </label>

                  <input
                    name="code"
                    value={
                      institutionForm.code
                    }
                    onChange={
                      updateInstitutionForm
                    }
                    placeholder="e.g. CT002"
                    required
                  />
                </div>

                <div>
                  <label>
                    City
                  </label>

                  <input
                    name="city"
                    value={
                      institutionForm.city
                    }
                    onChange={
                      updateInstitutionForm
                    }
                  />
                </div>

                <div>
                  <label>
                    State
                  </label>

                  <input
                    name="state"
                    value={
                      institutionForm.state
                    }
                    onChange={
                      updateInstitutionForm
                    }
                  />
                </div>

                <div>
                  <label>
                    Phone Number
                  </label>

                  <input
                    name="phoneNumber"
                    value={
                      institutionForm.phoneNumber
                    }
                    onChange={
                      updateInstitutionForm
                    }
                  />
                </div>

                <div>
                  <label>
                    Email
                  </label>

                  <input
                    type="email"
                    name="email"
                    value={
                      institutionForm.email
                    }
                    onChange={
                      updateInstitutionForm
                    }
                  />
                </div>
              </div>

              <div className="question-full-field">
                <label>
                  Address
                </label>

                <textarea
                  name="address"
                  value={
                    institutionForm.address
                  }
                  onChange={
                    updateInstitutionForm
                  }
                  rows="3"
                />
              </div>

              <label className="checkbox-line">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={
                    institutionForm.isActive
                  }
                  onChange={
                    updateInstitutionForm
                  }
                />

                <span>
                  Active
                </span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeInstitutionModal
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingInstitution
                      ? 'Update Institution'
                      : 'Create Institution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          PROGRAMME MODAL
          ===================================================== */}

      {showProgrammeModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Academic Setup
                </span>

                <h2>
                  {editingProgramme
                    ? 'Edit Programme'
                    : 'Create Programme'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeProgrammeModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveProgramme
              }
            >
              <div className="question-form-grid">
                <div>
                  <label>
                    Programme Name *
                  </label>

                  <input
                    name="name"
                    value={
                      programmeForm.name
                    }
                    onChange={
                      updateProgrammeForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Programme Code *
                  </label>

                  <input
                    name="code"
                    value={
                      programmeForm.code
                    }
                    onChange={
                      updateProgrammeForm
                    }
                    placeholder="e.g. GN"
                    required
                  />
                </div>

                <div>
                  <label>
                    Duration Months
                  </label>

                  <input
                    type="number"
                    name="durationMonths"
                    min="1"
                    step="1"
                    value={
                      programmeForm.durationMonths
                    }
                    onChange={
                      updateProgrammeForm
                    }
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
                    programmeForm.description
                  }
                  onChange={
                    updateProgrammeForm
                  }
                  rows="3"
                />
              </div>

              <label className="checkbox-line">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={
                    programmeForm.isActive
                  }
                  onChange={
                    updateProgrammeForm
                  }
                />

                <span>
                  Active
                </span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeProgrammeModal
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingProgramme
                      ? 'Update Programme'
                      : 'Create Programme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          SUBJECT MODAL
          ===================================================== */}

      {showSubjectModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Academic Setup
                </span>

                <h2>
                  {editingSubject
                    ? 'Edit Course'
                    : 'Create Course'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeSubjectModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveSubject
              }
            >
              <div className="question-form-grid">
                <div>
                  <label>
                    Programme *
                  </label>

                  <select
                    name="programmeId"
                    value={
                      subjectForm.programmeId
                    }
                    onChange={
                      updateSubjectForm
                    }
                    required
                  >
                    <option value="">
                      Select programme
                    </option>

                    {programmes
                      .filter(
                        (x) =>
                          x.isActive !==
                          false
                      )
                      .map(
                        (programme) => (
                          <option
                            key={
                              programme.id
                            }
                            value={
                              programme.id
                            }
                          >
                            {programme.name} (
                            {programme.code})
                          </option>
                        )
                      )}
                  </select>
                </div>

                <div>
                  <label>
                    Course Name *
                  </label>

                  <input
                    name="name"
                    value={
                      subjectForm.name
                    }
                    onChange={
                      updateSubjectForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Course Code *
                  </label>

                  <input
                    name="code"
                    value={
                      subjectForm.code
                    }
                    onChange={
                      updateSubjectForm
                    }
                    placeholder="e.g. MSN"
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
                      subjectForm.passMarkPercentage
                    }
                    onChange={
                      updateSubjectForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Maximum Score
                  </label>

                  <input
                    type="number"
                    name="maximumScore"
                    min="0.01"
                    step="0.01"
                    value={
                      subjectForm.maximumScore
                    }
                    onChange={
                      updateSubjectForm
                    }
                    required
                  />
                </div>
              </div>

              <label className="checkbox-line">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={
                    subjectForm.isActive
                  }
                  onChange={
                    updateSubjectForm
                  }
                />

                <span>
                  Active
                </span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeSubjectModal
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingSubject
                      ? 'Update Course'
                      : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          TOPIC MODAL
          ===================================================== */}

      {showTopicModal && (
        <div className="modal-backdrop">
          <div className="modal-card question-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  Academic Setup
                </span>

                <h2>
                  {editingTopic
                    ? 'Edit Topic'
                    : 'Create Topic'}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeTopicModal
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                saveTopic
              }
            >
              <div className="question-form-grid">
                <div>
                  <label>
                    Subject *
                  </label>

                  <select
                    name="subjectId"
                    value={
                      topicForm.subjectId
                    }
                    onChange={
                      updateTopicForm
                    }
                    required
                  >
                    <option value="">
                      Select subject
                    </option>

                    {subjects
                      .filter(
                        (x) =>
                          x.isActive !==
                          false
                      )
                      .map(
                        (subject) => (
                          <option
                            key={
                              subject.id
                            }
                            value={
                              subject.id
                            }
                          >
                            {subject.name} (
                            {subject.code})
                          </option>
                        )
                      )}
                  </select>
                </div>

                <div>
                  <label>
                    Topic Name *
                  </label>

                  <input
                    name="topicName"
                    value={
                      topicForm.topicName
                    }
                    onChange={
                      updateTopicForm
                    }
                    required
                  />
                </div>

                <div>
                  <label>
                    Topic Code *
                  </label>

                  <input
                    name="topicCode"
                    value={
                      topicForm.topicCode
                    }
                    onChange={
                      updateTopicForm
                    }
                    placeholder="e.g. CVS"
                    required
                  />
                </div>

                <div>
                  <label>
                    Display Order
                  </label>

                  <input
                    type="number"
                    name="displayOrder"
                    min="0"
                    step="1"
                    value={
                      topicForm.displayOrder
                    }
                    onChange={
                      updateTopicForm
                    }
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
                    topicForm.description
                  }
                  onChange={
                    updateTopicForm
                  }
                  rows="3"
                />
              </div>

              <label className="checkbox-line">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={
                    topicForm.isActive
                  }
                  onChange={
                    updateTopicForm
                  }
                />

                <span>
                  Active
                </span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeTopicModal
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingTopic
                      ? 'Update Topic'
                      : 'Create Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Administration