import { Badge } from '@/components/ui/badge'

import { formatDate } from '../format'
import type { Match } from '../types'
import type { TeamLookup } from './match-list'
import { Crest, panelClass } from './public-shell'

const ROUNDS: Array<{ key: string; label: string }> = [
  { key: 'round_of_16', label: 'Octavos de Final' },
  { key: 'quarterfinals', label: 'Cuartos de Final' },
  { key: 'semifinals', label: 'Semifinales' },
  { key: 'final', label: 'Final' },
  { key: 'third_place', label: 'Tercer Lugar' },
]

const LEG_LABEL = { first: 'Ida', second: 'Vuelta' } as const

/** Playoff bracket built from the published matches with phase = playoffs, grouped by playoff_round. */
export function PlayoffBracket({ matches, teams }: { matches: Match[]; teams: TeamLookup }) {
  const playoffs = matches
    .filter((m) => m.phase === 'playoffs')
    .sort((a, b) => (a.playoff_position ?? 0) - (b.playoff_position ?? 0) || (a.leg ?? '').localeCompare(b.leg ?? ''))

  return (
    <div className="space-y-6">
      {ROUNDS.map(({ key, label }) => {
        const round = playoffs.filter((m) => m.playoff_round === key)
        if (round.length === 0) return null
        return (
          <section key={key} aria-labelledby={`bracket-${key}`} className="space-y-3">
            <h3 id={`bracket-${key}`} className="font-display text-lg font-bold text-white">{label}</h3>
            <ul className="grid gap-2 md:grid-cols-2">
              {round.map((m) => (
                <li key={m.id}>
                  <BracketMatch match={m} teams={teams} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function BracketMatch({ match, teams }: { match: Match; teams: TeamLookup }) {
  const home = teams.get(match.home_team_id)
  const away = teams.get(match.away_team_id)
  const showScore = match.status === 'finished' || match.status === 'in_progress'
  const finished = match.status === 'finished'
  const sides = [
    { team: home, score: match.home_score, won: finished && match.home_score > match.away_score },
    { team: away, score: match.away_score, won: finished && match.away_score > match.home_score },
  ]
  return (
    <div className={`${panelClass} overflow-hidden`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-2 text-xs text-slate-500">
        <span>
          {match.leg && <span className="mr-1.5 font-medium text-slate-300">{LEG_LABEL[match.leg as keyof typeof LEG_LABEL]}</span>}
          {formatDate(match.match_date)}
          {match.match_time ? ` · ${match.match_time.slice(0, 5)}` : ''}
        </span>
        {match.status === 'in_progress' && <Badge className="border-0 bg-gol-400/15 text-[10px] text-gol-300">En vivo</Badge>}
        {match.field_number ? <span>Cancha {match.field_number}</span> : null}
      </div>
      <ul>
        {sides.map(({ team, score, won }, i) => (
          <li key={i} className={`flex items-center gap-3 px-4 py-2.5 ${won ? 'bg-gol-400/[0.06]' : ''}`}>
            <Crest name={team?.name ?? '?'} logo={team?.logo} solid={false} className="size-7 rounded-full" />
            <span className={`min-w-0 flex-1 truncate text-sm font-medium ${won ? 'text-white' : finished ? 'text-slate-400' : 'text-white'}`}>{team?.name ?? 'Por definir'}</span>
            <span className={`tabular font-display text-lg font-bold ${won ? 'text-gol-400' : 'text-slate-300'}`}>{showScore ? score : '–'}</span>
          </li>
        ))}
      </ul>
      {showScore && <p className="sr-only">{`${match.home_score} - ${match.away_score}`}</p>}
    </div>
  )
}
