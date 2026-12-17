import type { Match } from '../types'

/** Today's calendar day (local) as YYYY-MM-DD. */
export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** Scheduled or in progress, dated before today: a result is probably missing. */
export function isOverdue(match: Pick<Match, 'status' | 'match_date'>, today = todayKey()) {
  return (match.status === 'scheduled' || match.status === 'in_progress') && !!match.match_date && match.match_date.slice(0, 10) < today
}

/** "17 oct" or "17 – 18 oct" style range covering the given matches. */
export function dateRange(matches: Pick<Match, 'match_date'>[]) {
  const days = matches.map((m) => new Date(m.match_date)).filter((d) => !Number.isNaN(d.getTime()))
  if (days.length === 0) return ''
  const times = days.map((d) => d.getTime())
  const first = new Date(Math.min(...times))
  const last = new Date(Math.max(...times))
  const fmt = (d: Date) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  return first.toDateString() === last.toDateString() ? fmt(first) : `${fmt(first)} – ${fmt(last)}`
}
