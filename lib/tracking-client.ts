'use client'

/** Browser-side helpers shared by every tracker. Safe to import from client components only. */

export interface TrackingEvent {
  type: string
  productId?: string
  professionalId?: string
  metadata?: Record<string, unknown>
}

const VISITOR_KEY = 'tz_vid'
const SESSION_KEY = 'tz_session_id'
const LANDED_KEY = 'tz_landed'
const SEEN_PREFIX = 'tz_seen:'
const SEEN_WINDOW_MS = 30 * 60 * 1000

function randomId(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = randomId()
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

export function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = `s_${randomId()}`
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

let cachedAttribution: { path: string; value: { referrer: string; utmSource: string; internalNav: boolean } } | null = null

/**
 * document.referrer never updates on client-side navigation, so only the first page of a session is
 * attributed to the external referrer. Every later page is an internal navigation.
 */
function getAttribution() {
  const path = window.location.pathname
  if (cachedAttribution && cachedAttribution.path === path) return cachedAttribution.value

  let landed = false
  try {
    landed = sessionStorage.getItem(LANDED_KEY) === '1'
    sessionStorage.setItem(LANDED_KEY, '1')
  } catch {
    // ignore
  }
  const params = new URLSearchParams(window.location.search)
  const value = landed
    ? { referrer: '', utmSource: '', internalNav: true }
    : { referrer: document.referrer || '', utmSource: params.get('utm_source') || '', internalNav: false }
  cachedAttribution = { path, value }
  return value
}

/** True the first time a target is seen within the dedupe window (cheap client-side guard). */
export function shouldCountVisit(kind: string, targetId: string): boolean {
  const key = `${SEEN_PREFIX}${kind}:${targetId}`
  try {
    const last = Number(sessionStorage.getItem(key) || 0)
    if (last && Date.now() - last < SEEN_WINDOW_MS) return false
    sessionStorage.setItem(key, String(Date.now()))
  } catch {
    // storage unavailable: let the server de-duplicate
  }
  return true
}

export function sendTrackingEvents(events: TrackingEvent[]) {
  if (!events.length || typeof window === 'undefined') return
  const attribution = getAttribution()
  const payload = JSON.stringify({
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    ...attribution,
    events,
  })

  try {
    if (navigator.sendBeacon) {
      const ok = navigator.sendBeacon('/api/analytics/collect', new Blob([payload], { type: 'application/json' }))
      if (ok) return
    }
    fetch('/api/analytics/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // tracking must never break the page
  }
}
