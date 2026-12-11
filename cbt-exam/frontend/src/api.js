
const API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

const TOKEN_KEY = 'rocky_access_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function saveToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export async function api(path, options = {}) {
  const token = getToken()

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })

  const raw = await response.text()
  let data = null

  try {
    data = raw ? JSON.parse(raw) : null
  } catch {
    data = raw
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearToken()
    }

    const detail = data?.detail || data?.message || `Request failed (${response.status})`
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail))
  }

  return data
}

export const getSiteStatus = () => api('/site-status')
export const getExams = (activeOnly = true) => api(`/exams?active_only=${activeOnly}`)
export const getExam = (id, userId) => api(`/exams/${id}${userId ? `?user_id=${userId}` : ''}`)
export const getExamAdmin = (id, userId) => api(`/exams/${id}/admin?user_id=${userId}`)
export const getResults = (userId) => api(`/results/${userId}`)
export const getResultDetail = (resultId, userId) => api(`/results/detail/${resultId}?user_id=${userId}`)

export const login = async (p) => {
  const data = await api('/login', {
    method: 'POST',
    body: JSON.stringify(p),
  })

  if (data?.access_token) {
    saveToken(data.access_token)
  }

  return data
}

export const register = (p) => api('/register', {
  method: 'POST',
  body: JSON.stringify(p),
})

export const submitExam = (p) => api('/submit', {
  method: 'POST',
  body: JSON.stringify(p),
})

export const startSession = (examId, userId) =>
  api(`/sessions/start?exam_id=${examId}&user_id=${userId}`, { method: 'POST' })

export const createExam = (p, userId) =>
  api(`/exams?user_id=${userId}`, { method: 'POST', body: JSON.stringify(p) })

export const updateExam = (id, p, userId) =>
  api(`/exams/${id}?user_id=${userId}`, { method: 'PUT', body: JSON.stringify(p) })

export const setShuffle = (id, flags, userId) =>
  api(`/exams/${id}/shuffle?user_id=${userId}`, { method: 'PATCH', body: JSON.stringify(flags) })

export const toggleExam = (id, isActive, userId) =>
  api(`/exams/${id}/toggle?user_id=${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  })

export const deleteExam = (id, userId) =>
  api(`/exams/${id}?user_id=${userId}`, { method: 'DELETE' })

export const getAdminResults = (userId) => api(`/admin/results?user_id=${userId}`)
export const getAdminStats = (userId) => api(`/admin/stats?user_id=${userId}`)
export const getAdminUsers = (userId) => api(`/admin/users?user_id=${userId}`)

export const deleteUser = (targetId, userId) =>
  api(`/admin/users/${targetId}?user_id=${userId}`, { method: 'DELETE' })

export const getLiveSessions = (userId) => api(`/admin/live-sessions?user_id=${userId}`)

export const toggleSite = (enabled, userId) =>
  api(`/admin/site?user_id=${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  })
