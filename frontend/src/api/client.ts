import type { AutocompleteResult, CreateEventRequest, DashboardStats, LifeEvent, RandomEventSuggestion } from '../types'

// In Docker: frontend is on :3000, backend is on :8080 — same hostname, different port.
// In dev: Vite proxy forwards /api and /ws to :8080 automatically.
// We detect prod vs dev by checking if we're on port 3000 without a dev server.
function getAPIBase(): string {
  if (typeof window === 'undefined') return 'http://localhost:8080'
  const { protocol, hostname } = window.location
  // In production Docker build, backend is always on port 8080 same host
  return `${protocol}//${hostname}:8080`
}

function getWSBase(): string {
  if (typeof window === 'undefined') return 'ws://localhost:8080'
  const { hostname } = window.location
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${hostname}:8080`
}

const BASE = getAPIBase()

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  autocomplete: (q: string) =>
    req<AutocompleteResult[]>(`/api/autocomplete?q=${encodeURIComponent(q)}`),

  createEvent: (data: CreateEventRequest) =>
    req<LifeEvent>('/api/events', { method: 'POST', body: JSON.stringify(data) }),

  getEvents: (limit = 20) =>
    req<LifeEvent[]>(`/api/events?limit=${limit}`),

  searchEvents: (q: string) =>
    req<LifeEvent[]>(`/api/events/search?q=${encodeURIComponent(q)}`),

  getDashboard: () =>
    req<DashboardStats>('/api/dashboard'),

  getRandomEvents: () =>
    req<RandomEventSuggestion[]>('/api/random-events'),
}

export function createWebSocket(onMessage: (msg: unknown) => void): WebSocket {
  const url = `${getWSBase()}/ws`
  console.log('[WS] connecting to', url)
  const ws = new WebSocket(url)

  ws.onmessage = (e) => {
    try {
      onMessage(JSON.parse(e.data))
    } catch {}
  }

  ws.onerror = (e) => console.warn('[WS] error', e)

  return ws
}
