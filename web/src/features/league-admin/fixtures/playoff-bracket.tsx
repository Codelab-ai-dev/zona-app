import { Trophy } from 'lucide-react'

import { cn } from '@/lib/utils'

import type { Match, PlayoffRound } from './types'

interface PlayoffBracketProps {
  matches: Match[]
  /** team id -> name; falls back to a short id. */
  teamNames?: Record<string, string>
}

const ROUND_LABEL: Record<PlayoffRound, string> = {
  quarterfinals: 'Cuartos de Final',
  semifinals: 'Semifinales',
  final: 'Final',
  third_place: 'Tercer Lugar',
}
const MAIN_ROUNDS: PlayoffRound[] = ['quarterfinals', 'semifinals', 'final']
const TIES_IN: Record<string, number> = { quarterfinals: 4, semifinals: 2, final: 1 }

/** One knockout pairing: a single match or its two legs. */
interface Tie {
  key: string
  round: PlayoffRound
  matches: Match[]
  teamA: string
  teamB: string
}

const goalsOf = (m: Match, team: string) => (m.home_team_id === team ? m.home_score : m.away_score)
const pensOf = (m: Match, team: string) => (m.home_team_id === team ? m.home_penalties : m.away_penalties)

function toTies(matches: Match[]): Tie[] {
  const byKey = new Map<string, Match[]>()
  for (const m of matches) {
    if (!m.playoff_round) continue
    // Without a position, every match is its own tie.
    const key = `${m.playoff_round}-${m.playoff_position ?? m.id}`
    byKey.set(key, [...(byKey.get(key) ?? []), m])
  }
  return [...byKey.entries()]
    .map(([key, ms]) => {
      const sorted = [...ms].sort((a, b) => (a.leg === 'second' ? 1 : 0) - (b.leg === 'second' ? 1 : 0))
      const first = sorted[0]!
      return { key, round: first.playoff_round!, matches: sorted, teamA: first.home_team_id, teamB: first.away_team_id }
    })
    .sort((a, b) => (a.matches[0]!.playoff_position ?? 0) - (b.matches[0]!.playoff_position ?? 0))
}

/** Aggregate score and, once every leg is finished, the winner (penalties of the last leg break a tie). */
function outcome(tie: Tie) {
  const done = tie.matches.every((m) => m.status === 'finished')
  const a = tie.matches.reduce((sum, m) => sum + goalsOf(m, tie.teamA), 0)
  const b = tie.matches.reduce((sum, m) => sum + goalsOf(m, tie.teamB), 0)
  const last = tie.matches[tie.matches.length - 1]!
  const penA = pensOf(last, tie.teamA)
  const penB = pensOf(last, tie.teamB)
  let winner: string | undefined
  if (done) {
    if (a !== b) winner = a > b ? tie.teamA : tie.teamB
    else if (penA != null && penB != null && penA !== penB) winner = penA > penB ? tie.teamA : tie.teamB
  }
  return { done, a, b, penA: a === b ? penA : undefined, penB: a === b ? penB : undefined, winner }
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

const when = (m: Match) => {
  const day = m.match_date ? new Date(m.match_date).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'Fecha por definir'
  return [day, m.match_time?.slice(0, 5), m.field_number ? `Cancha ${m.field_number}` : null].filter(Boolean).join(' · ')
}

function TieCard({ tie, nameOf }: { tie: Tie; nameOf: (id: string) => string }) {
  const res = outcome(tie)
  const legs = tie.matches.length > 1
  const live = tie.matches.some((m) => m.status === 'in_progress')
  const started = tie.matches.some((m) => m.status !== 'scheduled')
  const A = nameOf(tie.teamA)
  const B = nameOf(tie.teamB)
  const label = legs ? `${A} vs ${B}, global ${res.a} - ${res.b}` : started ? `${A} ${res.a} - ${res.b} ${B}` : `${A} vs ${B}`

  const row = (team: string, name: string, total: number, pens?: number) => {
    const won = res.winner === team
    const lost = res.winner && !won
    return (
      <div className={cn('flex items-center gap-2 px-3 py-2', won && 'bg-gol-400/10')}>
        <span
          className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold', won ? 'border-gol-400/40 bg-gol-400/15 text-gol-200' : 'border-white/15 bg-slate-800 text-white/70')}
          aria-hidden="true"
        >
          {initials(name)}
        </span>
        <span className={cn('min-w-0 flex-1 truncate text-sm', won ? 'font-semibold text-white' : lost ? 'text-white/50' : 'text-white/90')}>{name}</span>
        {legs &&
          tie.matches.map((m) => (
            <span key={m.id} className="w-6 text-center text-xs tabular-nums text-white/50">
              {m.status === 'scheduled' ? '–' : goalsOf(m, team)}
            </span>
          ))}
        <span className={cn('w-7 text-right text-base font-bold tabular-nums', won ? 'text-gol-300' : 'text-white')}>
          {started ? total : ''}
          {pens != null && <sup className="ml-0.5 text-[10px] font-medium text-white/60">({pens})</sup>}
        </span>
      </div>
    )
  }

  return (
    <article aria-label={label} className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/50">
      {legs && (
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-1 text-[10px] uppercase text-white/40" aria-hidden="true">
          <span className="flex-1 pl-9">Equipo</span>
          <span className="w-6 text-center">Ida</span>
          <span className="w-6 text-center">Vta</span>
          <span className="w-7 text-right">Glob</span>
        </div>
      )}
      <div className="divide-y divide-white/10">
        {row(tie.teamA, A, res.a, res.penA)}
        {row(tie.teamB, B, res.b, res.penB)}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3 py-1.5 text-[11px] text-white/50">
        <span className="truncate">{when(tie.matches.find((m) => m.status !== 'finished') ?? tie.matches[tie.matches.length - 1]!)}</span>
        {live ? (
          <span className="shrink-0 rounded-full bg-gol-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">EN VIVO</span>
        ) : res.done ? (
          <span className="shrink-0 text-gol-300">Terminado</span>
        ) : null}
      </div>
      {legs &&
        tie.matches.map(
          (m) =>
            m.status !== 'scheduled' && (
              <p key={m.id} className="sr-only">
                {m.leg === 'second' ? 'Vuelta' : 'Ida'}: {nameOf(m.home_team_id)} {m.home_score} - {m.away_score} {nameOf(m.away_team_id)}
              </p>
            ),
        )}
    </article>
  )
}

function Placeholder() {
  return (
    <div className="rounded-xl border border-dashed border-white/15 px-3 py-5 text-center text-xs text-white/45">
      Por definir
      <span className="block text-[10px] text-white/35">con los ganadores de la ronda anterior</span>
    </div>
  )
}

/**
 * Knockout bracket built from matches with phase='playoffs': one column per
 * round (quarterfinals → final), ties with both legs and the aggregate, and
 * the rounds still to come as placeholders (the API creates them from the winners).
 */
export function PlayoffBracket({ matches: allMatches, teamNames = {} }: PlayoffBracketProps) {
  const playoffMatches = allMatches.filter((m) => m.phase === 'playoffs')

  if (playoffMatches.length === 0) {
    return <div className="rounded-xl border border-dashed border-white/20 p-8 text-center text-white/70">No hay partidos de llave generados</div>
  }

  const nameOf = (id: string) => (id ? (teamNames[id] ?? `Equipo ${id.slice(0, 8)}`) : '—')
  const ties = toTies(playoffMatches)
  const firstRound = MAIN_ROUNDS.find((r) => ties.some((t) => t.round === r))
  const columns = firstRound ? MAIN_ROUNDS.slice(MAIN_ROUNDS.indexOf(firstRound)) : []
  const thirdPlace = ties.filter((t) => t.round === 'third_place')
  const finalTie = ties.find((t) => t.round === 'final')
  const champion = finalTie ? outcome(finalTie).winner : undefined

  return (
    <div className="space-y-5">
      {champion && (
        <div className="flex items-center gap-3 rounded-2xl border border-gol-400/30 bg-gol-400/10 p-4">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gol-400 text-slate-950">
            <Trophy className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wider text-gol-300">Campeón</p>
            <p className="font-display text-xl font-extrabold text-white">{nameOf(champion)}</p>
          </div>
        </div>
      )}

      <div className={cn('grid gap-5', columns.length === 3 ? 'lg:grid-cols-3' : columns.length === 2 ? 'lg:grid-cols-2' : '')}>
        {columns.map((round) => {
          const roundTies = ties.filter((t) => t.round === round)
          const missing = Math.max(0, TIES_IN[round]! - roundTies.length)
          // Placeholders only for rounds the API will still create.
          const pending = roundTies.length === 0 ? missing : 0
          return (
            <section key={round} aria-label={ROUND_LABEL[round]} className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-white/70">{ROUND_LABEL[round]}</h3>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {roundTies.map((tie) => (
                  <TieCard key={tie.key} tie={tie} nameOf={nameOf} />
                ))}
                {Array.from({ length: pending }, (_, i) => (
                  <Placeholder key={i} />
                ))}
              </div>
              {round === 'final' && thirdPlace.length > 0 && (
                <div className="mt-2 space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-white/70">{ROUND_LABEL.third_place}</h3>
                  {thirdPlace.map((tie) => (
                    <TieCard key={tie.key} tie={tie} nameOf={nameOf} />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
