import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { QueryState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import {
  useTeam,
  useTeamPlayers,
  useTeamMatches,
  useTeamPlayerStats,
  useTeamStats,
  useTeamSuspensions,
  useTopScorers,
  useTournamentStandings,
} from '../api'
import { DisciplineCard, FormStrip, NextMatchCard, ResultsCard, ScorersCard, SquadCard, fromTeam } from '../components/overview-panels'
import { RefereeReportModal } from '../components/referee-report-modal'
import { StatTile } from '../components/stat-tile'
import { glassCard } from '../glass'
import { useTeamNames } from '../team-names'
import type { Match, Player, Suspension, Team, TeamStats } from '../types'
import { initials } from '../utils'

const byDate = (a: Match, b: Match) => a.match_date.localeCompare(b.match_date) || (a.match_time ?? '').localeCompare(b.match_time ?? '')

/** Team header: crest, name, table position, points and the latest form. */
function TeamHero({ team, stat, matches, teamId, nameOf }: { team: Team; stat: TeamStats; matches: Match[]; teamId: string; nameOf: (id: string) => string | undefined }) {
  const standings = useTournamentStandings(team.tournament_id)
  const table = standings.data?.data ?? []
  const position = table.find((s) => s.team_id === teamId)?.position
  const form = matches.slice(0, 5).reverse().map((m) => fromTeam(m, teamId, nameOf).outcome)

  return (
    <Card className={cn(glassCard, 'relative overflow-hidden')}>
      <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(110deg,black,transparent_60%)]" />
      <CardContent className="relative flex flex-col gap-5 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="size-16 shrink-0 border-2 border-white/15 sm:size-20">
            {team.logo && <AvatarImage src={team.logo} alt={`Escudo de ${team.name}`} className={crestImageClass} />}
            <AvatarFallback className="bg-slate-800 text-lg font-bold text-gol-300 sm:text-xl">{initials(team.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate font-display text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl">{team.name}</h2>
            <p className="mt-0.5 text-sm text-white/70">Resumen de rendimiento</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-white/60">Racha</span>
              <FormStrip outcomes={form} />
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 md:flex md:gap-8">
          <div>
            <dt className="text-xs text-white/60">Posición</dt>
            <dd className="text-3xl font-bold tabular-nums text-white">
              {position ? `${position}º` : '—'}
              {position && table.length > 0 && <span className="ml-1 text-sm font-normal text-white/50">de {table.length}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-white/60">Puntos</dt>
            <dd className="text-3xl font-bold tabular-nums text-gol-300">{stat.points}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

/** Resumen section: the team at a glance, its next match and what needs attention. */
export function TeamOverviewPage({ teamId }: { teamId: string }) {
  const team = useTeam(teamId)
  const stats = useTeamStats(teamId)
  const players = useTeamPlayers(teamId)
  const matches = useTeamMatches(teamId, { limit: 100 })
  const suspensions = useTeamSuspensions(teamId)
  const teamName = useTeamNames(teamId)
  const [reportMatchId, setReportMatchId] = useState<string | null>(null)

  const playerList = players.data?.data ?? []
  const published = (matches.data?.data ?? []).filter((m) => m.is_published)
  const finished = published.filter((m) => m.status === 'finished').sort((a, b) => byDate(b, a))
  const next = published.filter((m) => m.status === 'scheduled').sort(byDate)[0]

  return (
    <div className="space-y-4 md:space-y-6">
      <h1 className="sr-only">Resumen</h1>
      <QueryState query={stats} isEmpty={(res) => res.data.length === 0} loadingLabel="Cargando estadísticas…">
        {(res) => {
          const stat = res.data[0]
          if (!stat) return null
          return (
            <>
              <QueryState query={team} loadingLabel="Cargando información del equipo…">
                {(data) => <TeamHero team={data} stat={stat} matches={finished} teamId={teamId} nameOf={teamName} />}
              </QueryState>

              <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
                <NextMatchCard match={next} teamId={teamId} nameOf={teamName} />
                <ResultsCard teamId={teamId} matches={finished} teamName={teamName} onViewReport={setReportMatchId} />
              </div>

              <KeyNumbers stat={stat} active={playerList.filter((p) => p.is_active).length} total={playerList.length} />

              <Details stat={stat} teamId={teamId} players={playerList} suspensions={suspensions.data?.data ?? []} />
            </>
          )
        }}
      </QueryState>

      {reportMatchId && <RefereeReportModal open onOpenChange={(open) => !open && setReportMatchId(null)} matchId={reportMatchId} />}
    </div>
  )
}

interface DetailsProps {
  stat: TeamStats
  teamId: string
  players: Player[]
  suspensions: Suspension[]
}

/** Scorers, squad and discipline: the cards that need the per-player totals. */
function Details({ stat, teamId, players, suspensions }: DetailsProps) {
  const scorers = useTopScorers(stat.tournament_id)
  const top = (scorers.data?.data ?? []).filter((p) => p.team_id === teamId).slice(0, 3)
  // Player-derived figures need the per-player totals; without them the cards keep the team figures only.
  const playerStats = useTeamPlayerStats(teamId, stat.tournament_id).data?.data
  const goalsPerPlayer =
    playerStats && playerStats.length > 0 ? (playerStats.reduce((t, p) => t + p.goals, 0) / playerStats.length).toFixed(1) : undefined
  return (
    <>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
        <ScorersCard scorers={top} goalsPerPlayer={goalsPerPlayer} />
        <SquadCard players={players} stats={playerStats} />
        <DisciplineCard yellow={stat.yellow_cards} red={stat.red_cards} suspensions={suspensions} players={players} stats={playerStats} />
      </div>
      <div className="flex justify-end">
        <Link
          to="/mi-equipo/estadisticas"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-gol-300 hover:text-gol-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400"
        >
          Ver estadísticas completas
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </>
  )
}

function KeyNumbers({ stat, active, total }: { stat: TeamStats; active: number; total: number }) {
  const diff = stat.goal_difference
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Partidos Jugados" value={stat.matches_played} hint={`${stat.matches_won} G · ${stat.matches_drawn} E · ${stat.matches_lost} P`} />
      <StatTile label="Diferencia de Goles" value={diff > 0 ? `+${diff}` : diff} hint={`${stat.goals_for} a favor · ${stat.goals_against} en contra`} />
      <StatTile label="Vallas Invictas" value={stat.clean_sheets} hint="Partidos sin recibir gol" />
      <StatTile label="Jugadores Activos" value={active} hint={`de ${total} registrados`} />
    </div>
  )
}
