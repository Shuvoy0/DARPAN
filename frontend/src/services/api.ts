/**
 * DARPAN API client — every backend call lives in this one file.
 * Requests go to /api/v1 (proxied to FastAPI in dev).
 */
import type { AnalysisRecord, CaseT, Comparison, HealthInfo, Observation, ProgressionData, QuestionnaireAnswers, User } from '../types'

const BASE = '/api/v1'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message)
  }
}

const csrf = () => document.cookie.split('; ').find((r) => r.startsWith('darpan_csrf='))?.split('=')[1] ?? ''

interface Opts { method?: string; json?: unknown; form?: FormData }

async function request<T>(path: string, { method = 'GET', json, form }: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {}
  let body: BodyInit | undefined
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  if (method !== 'GET') headers['X-CSRF-Token'] = csrf()
  let res: Response
  try {
    res = await fetch(BASE + path, { method, headers, body, credentials: 'include' })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the DARPAN server. Is the backend running?')
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const e = data?.error
    throw new ApiError(res.status, e?.code ?? 'ERROR', e?.message ?? 'Something went wrong.', e?.details)
  }
  return data as T
}

export const api = {
  health: () => request<HealthInfo>('/health'),
  auth: {
    register: (b: { full_name: string; email: string; password: string; consent: boolean }) => request<User>('/auth/register', { method: 'POST', json: b }),
    login: (b: { email: string; password: string; remember: boolean }) => request<User>('/auth/login', { method: 'POST', json: b }),
    logout: () => request<void>('/auth/logout', { method: 'POST' }),
    me: () => request<User>('/auth/me'),
    updateProfile: (full_name: string) => request<User>('/auth/me', { method: 'PATCH', json: { full_name } }),
    verifyEmail: (token: string) => request<void>('/auth/verify-email', { method: 'POST', json: { token } }),
    resendVerification: () => request<void>('/auth/resend-verification', { method: 'POST' }),
    forgot: (email: string) => request<void>('/auth/forgot-password', { method: 'POST', json: { email } }),
    reset: (token: string, password: string) => request<void>('/auth/reset-password', { method: 'POST', json: { token, password } }),
    changePassword: (current_password: string, new_password: string) => request<void>('/auth/change-password', { method: 'POST', json: { current_password, new_password } }),
    deleteAccount: (password: string) => request<void>('/auth/me', { method: 'DELETE', json: { password } }),
    exportUrl: `${BASE}/auth/export`,
  },
  cases: {
    list: (status?: string) => request<CaseT[]>(`/cases${status ? `?status=${status}` : ''}`),
    get: (id: string) => request<CaseT>(`/cases/${id}`),
    create: (b: { title: string; body_location?: string; description?: string }) => request<CaseT>('/cases', { method: 'POST', json: b }),
    update: (id: string, b: Partial<Pick<CaseT, 'title' | 'body_location' | 'description' | 'status'>>) => request<CaseT>(`/cases/${id}`, { method: 'PATCH', json: b }),
    remove: (id: string) => request<void>(`/cases/${id}`, { method: 'DELETE' }),
    createReport: (id: string) => request<{ id: string; download_url: string }>(`/cases/${id}/reports`, { method: 'POST' }),
  },
  observations: {
    all: () => request<Observation[]>('/observations'),
    forCase: (caseId: string) => request<Observation[]>(`/cases/${caseId}/observations`),
    get: (id: string) => request<Observation>(`/observations/${id}`),
    upload: (caseId: string, f: { image: Blob; filename: string; date: string; questionnaire?: QuestionnaireAnswers; body_location?: string; symptoms?: string }) => {
      const form = new FormData()
      form.append('image', f.image, f.filename)
      form.append('observation_date', f.date)
      if (f.questionnaire) form.append('questionnaire', JSON.stringify(f.questionnaire))
      if (f.body_location) form.append('body_location', f.body_location)
      if (f.symptoms) form.append('symptoms', f.symptoms)
      return request<Observation>(`/cases/${caseId}/observations`, { method: 'POST', form })
    },
    remove: (id: string) => request<void>(`/observations/${id}`, { method: 'DELETE' }),
  },
  analysis: {
    start: (observation_id: string) => request<AnalysisRecord>('/analysis', { method: 'POST', json: { observation_id } }),
    get: (id: string) => request<AnalysisRecord>(`/analysis/${id}`),
  },
  progression: {
    get: (caseId: string) => request<ProgressionData>(`/progression/${caseId}`),
    compare: (caseId: string, from: string, to: string) => request<Comparison>(`/progression/${caseId}/comparison?from_id=${from}&to_id=${to}`),
  },
}
