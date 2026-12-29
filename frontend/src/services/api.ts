import axios from 'axios'
import type { Invoice, InvoiceCorrection } from '../types/invoice'
import { getToken, UNAUTHORIZED_EVENT } from './session'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api'

export const client = axios.create({ baseURL: API_BASE_URL, timeout: 120_000 })

client.interceptors.request.use((config) => {
  const token = getToken()
  // Never send the token to any host other than our API.
  const target = new URL(config.url ?? '', API_BASE_URL)
  if (token && target.origin === new URL(API_BASE_URL).origin) {
    config.headers.Authorization = `Token ${token}`
  }
  return config
})

client.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
  }
  return Promise.reject(error)
})

/** True when the backend answered but the endpoint has not been built yet. */
export function isEndpointMissing(error: unknown): boolean {
  return axios.isAxiosError(error) && [404, 405].includes(error.response?.status ?? 0)
}

// Errors for nested fields such as line items arrive as objects inside arrays.
function collectMessages(data: unknown): string[] {
  if (typeof data === 'string') return [data]
  if (!data || typeof data !== 'object') return []
  return Object.entries(data).flatMap(([name, value]) => {
    const found = collectMessages(value)
    const isField = !Array.isArray(data) && !['detail', 'non_field_errors'].includes(name)
    return isField && Array.isArray(value) && typeof value[0] === 'string'
      ? [`${name.replaceAll('_', ' ')}: ${found.join(' ')}`]
      : found
  })
}

export function getErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Something went wrong.'
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond.'
  if (!error.response) return `Cannot reach the API at ${API_BASE_URL}. Is Django running?`

  const { data, status } = error.response
  // DRF validation errors look like { field: ["message"] } or { detail: "message" }
  if (data && typeof data === 'object') {
    const messages = collectMessages(data)
    if (messages.length) return messages.join(' ')
  }
  return `Request failed with status ${status}.`
}

export const invoiceApi = {
  async upload(file: File, onProgress: (percent: number) => void): Promise<Invoice> {
    const form = new FormData()
    form.append('invoice_file', file)
    const { data } = await client.post<Invoice>('/invoices/upload/', form, {
      onUploadProgress: (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
    })
    return data
  },

  async list(): Promise<Invoice[]> {
    const { data } = await client.get<Invoice[] | { results: Invoice[] }>('/invoices/')
    return Array.isArray(data) ? data : data.results
  },

  async detail(id: number): Promise<Invoice> {
    const { data } = await client.get<Invoice>(`/invoices/${id}/`)
    return data
  },

  async correct(id: number, changes: InvoiceCorrection): Promise<Invoice> {
    const { data } = await client.patch<Invoice>(`/invoices/${id}/`, changes)
    return data
  },

  async retry(id: number): Promise<Invoice> {
    const { data } = await client.post<Invoice>(`/invoices/${id}/retry/`)
    return data
  },

  async markReviewed(id: number): Promise<Invoice> {
    const { data } = await client.post<Invoice>(`/invoices/${id}/review/`)
    return data
  },

  /** Fetched as a blob because Django's X-Frame-Options blocks framing the media URL. */
  async file(url: string): Promise<Blob> {
    const { data } = await client.get<Blob>(url, { responseType: 'blob' })
    return data
  },
}
