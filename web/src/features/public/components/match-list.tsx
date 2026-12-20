import { cn } from '@/lib/utils'

import { formatDate } from '../format'
import type { Match } from '../types'
import { Crest } from './public-shell'

export interface TeamRef {
  name: string
  logo?: string
}

/** Public match payloads carry team ids only; names come from a lookup. */
export type TeamLookup = Map<string, TeamRef>

const STATUS_LABEL: Record<Match['status'], string> = {
  scheduled: 'Programado',
  in_progress: 'En vivo',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
}

const STATUS_PILL: Record<Match['status'], string> = {
  scheduled: 'border-slate-700 text-slate-300',
  in_progress: 'border-gol-400/40 bg-gol-400/10 text-gol-300',
  finished: 'border-transparent bg-slate-800 text-slate-400',
  cancelled: 'border-red-500/30 bg-red-500/10 text-red-300',
}

export function MatchList({ matches, teams }: { matches: Match[]; teams: TeamLookup }) {
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {matches.map((match) => (
        <li key={match.id}>
          <MatchCard match={match} teams={teams} />
        </li>
      ))}
    </ul>
  )
}

/**
 * One fixture: crests above the names (long names wrap, never push the
 * score), score or kick-off time in the middle. Screen readers get a
 * one-line summary instead of the visual grid.
 */
export function MatchCard({ match, teams, highlight }: { match: Match; teams: TeamLookup; highlight?: string }) {
  const home = teams.get(match.home_team_id)
  const away = teams.get(match.away_team_id)
  const homeName = home?.name ?? 'Local'
  const awayName = away?.name ?? 'Visitante'
  const showScore = match.status === 'finished' || match.status === 'in_progress'
  const finished = match.status === 'finished'
  const summary = showScore
    ? `${homeName} ${match.home_score}, ${awayName} ${match.away_score}`
    : `${homeName} contra ${awayName}`
  const homeLost = finished && match.home_score < match.away_score
  const awayLost = finished && match.away_score < match.home_score

  return (
    <article className={cn('rounded-2xl border bg-slate-900 p-4 transition-colors', match.status === 'in_progress' ? 'border-gol-400/40' : 'border-slate-800 hover:border-slate-700')}>
      <p className="sr-only">
        {summary}. {STATUS_LABEL[match.status]}. {formatDate(match.match_date)}
      </p>
      <div aria-hidden="true">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <p className="flex min-w-0 items-center gap-1.5 truncate">
            {match.round ? <span className="font-medium text-slate-300">Jornada {match.round}</span> : null}
            {match.round ? <span>·</span> : null}
            <span>{formatDate(match.match_date)}</span>
            {match.field_number ? (
              <>
                <span>·</span>
                <span>Cancha {match.field_number}</span>
              </>
            ) : null}
          </p>
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', STATUS_PILL[match.status])}>
            {match.status === 'in_progress' && <span className="size-1.5 animate-pulse rounded-full bg-gol-400 motion-reduce:animate-none" />}
            {STATUS_LABEL[match.status]}
          </span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
          <Side name={homeName} logo={home?.logo} dim={homeLost} mine={highlight === match.home_team_id} />
          <div className="flex min-w-[84px] flex-col items-center pt-2">
            {showScore ? (
              <p className="tabular font-display text-3xl font-extrabold tracking-tight text-white">
                <span className={homeLost ? 'text-slate-400' : undefined}>{match.home_score}</span>
                <span className="mx-1.5 text-slate-600">–</span>
                <span className={awayLost ? 'text-slate-400' : undefined}>{match.away_score}</span>
              </p>
            ) : (
              <>
                <p className="tabular font-display text-xl font-bold text-white">{match.match_time ? match.match_time.slice(0, 5) : 'Por definir'}</p>
                <p className="text-[11px] uppercase tracking-wide text-slate-500">vs</p>
              </>
            )}
          </div>
          <Side name={awayName} logo={away?.logo} dim={awayLost} mine={highlight === match.away_team_id} />
        </div>
      </div>
    </article>
  )
}

function Side({ name, logo, dim, mine }: { name: string; logo?: string; dim: boolean; mine: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Crest name={name} logo={logo} solid={false} className={cn('size-11 rounded-full', mine && 'border-gol-400/60')} />
      <p title={name} className={cn('line-clamp-2 break-words text-sm font-semibold leading-tight', mine ? 'text-gol-300' : dim ? 'text-slate-400' : 'text-white')}>
        {name}
      </p>
    </div>
  )
}
