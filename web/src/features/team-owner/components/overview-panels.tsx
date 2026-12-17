import { Ban, CalendarClock, FileText, MapPin, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { POSITION_GROUPS } from '../constants'
import { glassCard } from '../glass'
import type { Match, Player, PlayerStats, Suspension, TeamPlayerStats } from '../types'
import { initials } from '../utils'

/*
 * Panels of the Resumen section. Result colors match the Estadísticas charts
 * (validated on the dark surface) and always ship with a letter or a word, so
 * a result is never told by color alone.
 */
export type Outcome = 'win' | 'draw' | 'loss'

export const outcomeStyle: Record<Outcome, { letter: string; label: string; className: string }> = {
  win: { letter: 'G', label: 'Victoria', className: 'bg-[#62a000] text-white' },
  draw: { letter: 'E', label: 'Empate', className: 'bg-[#7c8799] text-white' },
  loss: { letter: 'P', label: 'Derrota', className: 'bg-[#eb6263] text-white' },
}

/** The match seen from the team: its goals, the rival's and the outcome. */
export function fromTeam(match: Match, teamId: string, nameOf: (id: string) => string | undefined) {
  const home = match.home_team_id === teamId
  const own = home ? match.home_score : match.away_score
  const other = home ? match.away_score : match.home_score
  const rivalId = home ? match.away_team_id : match.home_team_id
  const rival = (home ? match.away_team?.name : match.home_team?.name) ?? nameOf(rivalId) ?? 'Equipo rival'
  const outcome: Outcome = own > other ? 'win' : own === other ? 'draw' : 'loss'
  return { home, own, other, rival, outcome }
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const shortDate = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString('es-MX', { ...opts, timeZone: 'UTC' })

function Panel({ title, description, icon, action, children, className }: { title: string; description?: string; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn(glassCard, 'gap-4', className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base text-white">
            {icon}
            {title}
          </CardTitle>
          {description && <CardDescription className="mt-1 text-white/60">{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

/** The last results as G/E/P chips, oldest first so it reads like a streak. */
export function FormStrip({ outcomes }: { outcomes: Outcome[] }) {
  if (outcomes.length === 0) return <span className="text-xs text-white/50">Sin partidos jugados</span>
  return (
    <ol className="flex gap-1.5" aria-label={`Racha: ${outcomes.map((o) => outcomeStyle[o].label).join(', ')}`}>
      {outcomes.map((o, i) => (
        <li key={i} className={cn('flex size-6 items-center justify-center rounded-md text-xs font-bold', outcomeStyle[o].className)} aria-hidden="true">
          {outcomeStyle[o].letter}
        </li>
      ))}
    </ol>
  )
}

interface NextMatchProps {
  match: Match | undefined
  teamId: string
  nameOf: (id: string) => string | undefined
}

/** The next published fixture, the first thing an owner plans around. */
export function NextMatchCard({ match, teamId, nameOf }: NextMatchProps) {
  return (
    <Panel title="Próximo Partido" icon={<CalendarClock className="size-5" aria-hidden="true" />} className="border-gol-400/25">
      {match ? (
        (() => {
          const { home, rival } = fromTeam(match, teamId, nameOf)
          return (
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-gol-300">
                {match.round ? `Jornada ${match.round}` : 'Sin jornada'} · {home ? 'Local' : 'Visitante'}
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl">vs {rival}</p>
              <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Fecha</dt>
                  <CalendarClock className="size-4 text-white/50" aria-hidden="true" />
                  <dd>
                    {capitalize(shortDate(match.match_date, { weekday: 'long', day: 'numeric', month: 'long' }))}
                    {match.match_time && ` · ${match.match_time.slice(0, 5)}`}
                  </dd>
                </div>
                {match.field_number && (
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Cancha</dt>
                    <MapPin className="size-4 text-white/50" aria-hidden="true" />
                    <dd>Cancha {match.field_number}</dd>
                  </div>
                )}
              </dl>
            </div>
          )
        })()
      ) : (
        <p className="py-4 text-sm text-white/60">No hay partidos programados por ahora.</p>
      )}
    </Panel>
  )
}

interface ResultsCardProps {
  teamId: string
  matches: Match[]
  teamName: (id: string) => string | undefined
  onViewReport: (matchId: string) => void
}

/** The three most recent finished matches, newest first, each with its referee report. */
export function ResultsCard({ teamId, matches, teamName, onViewReport }: ResultsCardProps) {
  const finished = matches.slice(0, 3)
  return (
    <Panel title="Últimos Resultados">
      {finished.length === 0 ? (
        <p className="py-4 text-sm text-white/60">No hay partidos jugados aún</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {finished.map((match) => {
            const { own, other, rival, outcome } = fromTeam(match, teamId, teamName)
            const style = outcomeStyle[outcome]
            return (
              <li key={match.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold', style.className)} title={style.label} aria-hidden="true">
                  {style.letter}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">vs {rival}</p>
                  <p className="text-xs text-white/60">
                    {shortDate(match.match_date, { day: '2-digit', month: 'short' })}
                    {match.round && ` · Jornada ${match.round}`}
                  </p>
                </div>
                <p className="text-base font-bold tabular-nums text-white">
                  <span className="sr-only">{style.label} </span>
                  {own} - {other}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onViewReport(match.id)}
                  className="size-9 shrink-0 text-white/70 hover:bg-white/10 hover:text-white"
                  title="Ver cédula arbitral"
                  aria-label="Ver cédula arbitral"
                >
                  <FileText className="size-4" aria-hidden="true" />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

const rankTone = ['text-yellow-300', 'text-slate-300', 'text-orange-300']

/** Top three scorers of the team in its tournament. */
export function ScorersCard({ scorers, goalsPerPlayer }: { scorers: PlayerStats[]; goalsPerPlayer?: string }) {
  return (
    <Panel title="Máximos Goleadores" description={goalsPerPlayer ? `${goalsPerPlayer} goles por jugador` : undefined}>
      {scorers.length === 0 ? (
        <p className="py-4 text-sm text-white/60">Nadie ha marcado todavía</p>
      ) : (
        <ol className="space-y-2.5">
          {scorers.map((player, index) => (
            <li key={player.player_id} className="flex items-center gap-3">
              <span className={cn('w-4 text-center text-sm font-bold tabular-nums', rankTone[index])}>{index + 1}</span>
              <Avatar className="size-9 border border-white/15">
                {player.photo && <AvatarImage src={player.photo} alt={player.player_name} />}
                <AvatarFallback className="bg-slate-800 text-xs text-white/80">{initials(player.player_name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{player.player_name}</p>
                <p className="text-xs text-white/60">#{player.jersey_number}</p>
              </div>
              <p className="text-right">
                <span className="text-xl font-bold tabular-nums text-white">{player.goals}</span>
                <span className="ml-1 text-xs text-white/60">{player.goals === 1 ? 'gol' : 'goles'}</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

/** Active players per position as bars on one scale, plus minutes when known. */
export function SquadCard({ players, stats }: { players: Player[]; stats?: TeamPlayerStats[] }) {
  const active = players.filter((p) => p.is_active)
  const groups = POSITION_GROUPS.map(({ label, positions }) => ({ label, count: active.filter((p) => positions.includes(p.position)).length }))
  const max = Math.max(1, ...groups.map((g) => g.count))
  const minutes = stats?.reduce((t, p) => t + p.minutes_played, 0)
  return (
    <Panel title="Plantilla" description={`${active.length} de ${players.length} jugadores activos`}>
      {active.length === 0 ? (
        <p className="py-4 text-sm text-white/60">Sin jugadores activos</p>
      ) : (
        <dl className="space-y-2.5">
          {groups.map((g) => (
            <div key={g.label} className="grid grid-cols-[6.5rem_1fr_1.5rem] items-center gap-3">
              <dt className="text-xs text-white/80">{g.label}</dt>
              <div className="h-3 overflow-hidden" aria-hidden="true">
                {g.count > 0 && <div className="h-full rounded-r-[4px] bg-[#62a000]" style={{ width: `${(g.count / max) * 100}%` }} />}
              </div>
              <dd className={cn('text-right text-sm font-semibold tabular-nums', g.count ? 'text-white' : 'text-white/35')}>{g.count}</dd>
            </div>
          ))}
        </dl>
      )}
      {stats && minutes !== undefined && (
        <p className="mt-4 border-t border-white/10 pt-3 text-xs text-white/60">
          <span className="font-semibold text-white">{minutes.toLocaleString('es-MX')}'</span> jugados en total ·{' '}
          <span className="font-semibold text-white">{stats.length > 0 ? Math.round(minutes / stats.length) : 0}'</span> por jugador
        </p>
      )}
    </Panel>
  )
}

const suspensionLabels: Record<string, string> = {
  red_card: 'Tarjeta roja',
  yellow_accumulation: 'Acumulación de amarillas',
  disciplinary_committee: 'Comité disciplinario',
  other: 'Otro',
}

interface DisciplineProps {
  yellow: number
  red: number
  suspensions: Suspension[]
  players: Player[]
  stats?: TeamPlayerStats[]
}

/** Cards of the season and who cannot play the next match. */
export function DisciplineCard({ yellow, red, suspensions, players, stats }: DisciplineProps) {
  const active = suspensions.filter((s) => s.status === 'active')
  const clean = stats?.filter((p) => p.yellow_cards === 0 && p.red_cards === 0).length
  return (
    <Panel title="Disciplina" icon={<Ban className="size-5" aria-hidden="true" />}>
      <dl className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 p-2.5">
          <span className="h-5 w-3.5 shrink-0 rounded-sm bg-yellow-400" aria-hidden="true" />
          <dt className="text-xs text-white/70">Amarillas</dt>
          <dd className="ml-auto text-lg font-bold tabular-nums text-white">{yellow}</dd>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 p-2.5">
          <span className="h-5 w-3.5 shrink-0 rounded-sm bg-red-500" aria-hidden="true" />
          <dt className="text-xs text-white/70">Rojas</dt>
          <dd className="ml-auto text-lg font-bold tabular-nums text-white">{red}</dd>
        </div>
      </dl>
      {clean !== undefined && (
        <p className="mt-2 text-xs text-white/60">
          <span className="font-semibold text-white">{clean}</span> {clean === 1 ? 'jugador' : 'jugadores'} sin tarjetas
        </p>
      )}

      <div className="mt-4 border-t border-white/10 pt-3">
        {active.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-white/80">
            <ShieldCheck className="size-4 shrink-0 text-gol-400" aria-hidden="true" />
            Todos los jugadores están habilitados para jugar
          </p>
        ) : (
          <>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-red-300">
              {active.length} {active.length === 1 ? 'jugador suspendido' : 'jugadores suspendidos'}
            </p>
            <ul className="space-y-2">
              {active.map((s) => {
                const player = players.find((p) => p.id === s.player_id)
                const pending = Math.max(s.matches_to_serve - s.matches_served, 0)
                return (
                  <li key={s.id} className="rounded-lg border border-red-300/25 bg-red-500/10 p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-white">{player?.name ?? 'Jugador'}</span>
                      {player && <span className="text-xs text-white/60">#{player.jersey_number}</span>}
                      <span className="ml-auto shrink-0 text-xs font-semibold text-red-200">
                        {pending} de {s.matches_to_serve} {s.matches_to_serve === 1 ? 'partido' : 'partidos'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-white/60">
                      {suspensionLabels[s.suspension_type] ?? s.suspension_type}
                      {s.reason && ` · ${s.reason}`}
                    </p>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </Panel>
  )
}
