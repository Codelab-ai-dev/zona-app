import { useMemo } from 'react'

import { QueryState } from '@/components/states'

import { useTeamMatches, useTeamsByLeague } from '../api'
import { formatDate } from '../format'
import type { Match, Team } from '../types'

type Outcome = { letter: 'G' | 'E' | 'P'; label: string }

/** Result from the team's perspective; text + letter so color is never the only cue. */
export function outcomeFor(match: Match, teamId: string): Outcome | null {
  if (match.status !== 'finished') return null
  const mine = match.home_team_id === teamId ? match.home_score : match.away_score
  const theirs = match.home_team_id === teamId ? match.away_score : match.home_score
  if (mine > theirs) return { letter: 'G', label: 'Victoria' }
  if (mine < theirs) return { letter: 'P', label: 'Derrota' }
  return { letter: 'E', label: 'Empate' }
}

const OUTCOME = { G: 'bg-gol-400 text-slate-950', E: 'bg-slate-600 text-white', P: 'bg-red-500 text-white' }

const STATUS_LABEL: Partial<Record<Match['status'], string>> = {
  scheduled: 'Programado',
  in_progress: 'En vivo',
  cancelled: 'Cancelado',
}

/** Most recent first, so slicing keeps the latest games (the API order is not guaranteed). */
export function latestMatches(matches: Match[], limit: number): Match[] {
  return [...matches]
    .filter((m) => m.status !== 'cancelled')
    .sort((a, b) => b.match_date.localeCompare(a.match_date))
    .slice(0, limit)
}

export function TeamMatches({ team }: { team: Team }) {
  const matches = useTeamMatches(team.id)
  // Matches only carry team ids; one league-wide request resolves every opponent name.
  const leagueTeams = useTeamsByLeague(team.league_id)
  const names = useMemo(() => {
    const map = new Map((leagueTeams.data?.data ?? []).map((t) => [t.id, t.name]))
    map.set(team.id, team.name)
    return map
  }, [leagueTeams.data, team.id, team.name])

  return (
    <QueryState
      query={matches}
      loadingLabel="Cargando partidos…"
      isEmpty={(res) => res.data.length === 0}
      empty={<p className="text-sm text-slate-400">Aún no hay partidos publicados.</p>}
    >
      {(res) => (
        <ul className="divide-y divide-slate-800">
          {latestMatches(res.data, 5).map((match) => {
            const home = names.get(match.home_team_id) ?? 'Local'
            const away = names.get(match.away_team_id) ?? 'Visitante'
            const outcome = outcomeFor(match, team.id)
            const shown = match.status === 'finished' || match.status === 'in_progress'
            const side = (id: string, name: string) => (
              <span className={id === team.id ? 'font-semibold text-white' : 'text-slate-300'}>{name}</span>
            )
            return (
              <li key={match.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                {outcome ? (
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold ${OUTCOME[outcome.letter]}`} title={outcome.label}>
                    <span aria-hidden="true">{outcome.letter}</span>
                  </span>
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-[10px] text-slate-500" aria-hidden="true">vs</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug">
                    {side(match.home_team_id, home)}{' '}
                    {shown ? (
                      <span className="tabular mx-1 font-display font-bold text-white">
                        {match.home_score} - {match.away_score}
                      </span>
                    ) : (
                      <span className="mx-1 text-slate-500">vs</span>
                    )}{' '}
                    {side(match.away_team_id, away)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <time dateTime={match.match_date}>{formatDate(match.match_date)}</time>
                    <span aria-hidden="true">·</span>
                    {outcome ? <span>{outcome.label}</span> : <span className="text-gol-300">{STATUS_LABEL[match.status]}</span>}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </QueryState>
  )
}
