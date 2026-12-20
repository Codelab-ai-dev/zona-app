import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ListOrdered, Plus, Shield, Trophy, Users, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { ErrorState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { usePlayerRegistrationRequests, useTeamsByLeague } from '@/features/league-admin/teams/api'
import { cn } from '@/lib/utils'

import { useLeagueMatchCount, useLeaguePlayerCount, useStandings, useTournamentProgress, useTournaments, useUpcomingMatches, type UpcomingMatch } from '../api'
import type { Tournament } from '../types'

/*
 * Resumen of the league admin: what is being played now, what needs a look
 * and what comes next, in the same Zona Gol panel style as the other areas.
 */
const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

const formatName: Record<Tournament['tournament_format'], string> = {
  league: 'Liga',
  knockout: 'Eliminación',
  group_knockout: 'Grupos + Eliminación',
}

/** Date-only fields (tournament start/end) are read as calendar days, not shifted by the timezone. */
const day = (value: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString('es-MX', { ...opts, timeZone: 'UTC' })

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

function Panel({ title, icon: Icon, link, children, className }: { title: string; icon: LucideIcon; link?: { to: string; label: string }; children: ReactNode; className?: string }) {
  const id = `home-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id} className={cn(panel, 'p-4 sm:p-5', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 id={id} className="flex items-center gap-2 text-base font-semibold text-white">
          <Icon className="size-4 text-gol-300" aria-hidden="true" />
          {title}
        </h3>
        {link && (
          <Link to={link.to} className="inline-flex items-center gap-1 text-xs text-gol-300 hover:text-gol-200">
            {link.label} <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function Kpi({ label, value, hint, icon: Icon }: { label: string; value: ReactNode; hint: string; icon: LucideIcon }) {
  return (
    <div className={cn(panel, 'p-4')}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-white/70">{label}</p>
        <span className="flex size-8 items-center justify-center rounded-lg bg-gol-400/10 text-gol-300">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">{value}</p>
      <p className="mt-1 text-xs text-white/55">{hint}</p>
    </div>
  )
}

function Crest({ name, logo }: { name: string; logo?: string }) {
  return (
    <Avatar className="size-8 shrink-0 border border-white/15" aria-hidden="true">
      {logo && <AvatarImage src={logo} alt="" className={crestImageClass} />}
      <AvatarFallback className="bg-slate-800 text-[10px] font-semibold text-white/80">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

function UpcomingRow({ match }: { match: UpcomingMatch }) {
  const details = [match.round ? `Jornada ${match.round}` : null, match.match_time?.slice(0, 5), match.field_number ? `Cancha ${match.field_number}` : null].filter(Boolean)
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-white/10 bg-white/5 py-1.5 text-center">
        <span className="text-[10px] uppercase text-white/55">{day(match.match_date, { month: 'short' }).replace('.', '')}</span>
        <span className="text-lg font-bold leading-none tabular-nums text-white">{day(match.match_date, { day: 'numeric' })}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-white">
          <Crest name={match.home_team_name} logo={match.home_team_logo} />
          <span className="truncate">
            {match.home_team_name} vs {match.away_team_name}
          </span>
          <Crest name={match.away_team_name} logo={match.away_team_logo} />
        </p>
        {details.length > 0 && <p className="mt-1 text-xs text-white/55">{details.join(' · ')}</p>}
      </div>
    </li>
  )
}

function TournamentHero({ tournament, progress }: { tournament: Tournament; progress?: { total: number; finished: number; overdue: number } }) {
  const pct = progress && progress.total > 0 ? Math.round((progress.finished / progress.total) * 100) : 0
  return (
    <section aria-labelledby="home-active-title" className={cn(panel, 'relative overflow-hidden p-5 sm:p-6')}>
      <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(110deg,black,transparent_60%)]" />
      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-center">
        <div className="min-w-0">
          <p id="home-active-title" className="text-xs font-medium uppercase tracking-wider text-gol-300">
            Torneo Activo
          </p>
          <p className="mt-1 truncate font-display text-2xl font-extrabold text-white sm:text-3xl">{tournament.name}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-white/55">Formato</dt>
              <dd className="font-medium text-white">{formatName[tournament.tournament_format]}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/55">Período</dt>
              <dd className="font-medium text-white">
                {day(tournament.start_date)} – {day(tournament.end_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-white/55">Jornadas</dt>
              <dd className="font-medium tabular-nums text-white">{tournament.rounds_per_season}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/55">Inscripciones</dt>
              <dd>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
                    tournament.registration_open ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-white/15 bg-white/5 text-white/70',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', tournament.registration_open ? 'bg-gol-400' : 'bg-white/40')} aria-hidden="true" />
                  {tournament.registration_open ? 'Abiertas' : 'Cerradas'}
                </span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-950/40 p-4">
          <p className="text-xs text-white/55">Avance del torneo</p>
          {progress ? (
            <>
              <p className="mt-1 text-white">
                <span className="font-display text-3xl font-extrabold tabular-nums">{progress.finished}</span>
                <span className="text-sm text-white/60"> de {plural(progress.total, 'partido jugado', 'partidos jugados')}</span>
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                <div className="h-full rounded-full bg-gol-400" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-xs text-white/55">{progress.total === 0 ? 'Aún no hay partidos generados' : `${pct}% completado`}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/50" role="status">
              Cargando partidos…
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function NoTournament() {
  return (
    <section className={cn(panel, 'flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6')}>
      <div>
        <p className="font-semibold text-white">No hay un torneo activo</p>
        <p className="text-sm text-white/60">Crea o activa un torneo para empezar a programar jornadas.</p>
      </div>
      <Link to="/liga-admin/torneos" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gol-400 px-3 text-sm font-semibold text-slate-950 hover:bg-gol-300">
        <Plus className="size-4" aria-hidden="true" />
        Ir a Torneos
      </Link>
    </section>
  )
}

export function HomePage({ leagueId }: { leagueId: string }) {
  const tournaments = useTournaments(leagueId)
  const teams = useTeamsByLeague(leagueId)
  // Like the original: the most recently created active tournament.
  const activeTournament = [...(tournaments.data?.data ?? [])].filter((t) => t.is_active).sort((x, y) => y.created_at.localeCompare(x.created_at))[0]
  const players = useLeaguePlayerCount(leagueId)
  const matchCount = useLeagueMatchCount((tournaments.data?.data ?? []).map((t) => t.id))
  const progress = useTournamentProgress(activeTournament?.id)
  const upcomingMatches = useUpcomingMatches(activeTournament?.id)
  const standings = useStandings(activeTournament?.id)
  const requests = usePlayerRegistrationRequests(activeTournament?.id ?? '')

  if (tournaments.isPending || teams.isPending || players.isPending || matchCount.isPending) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">Estadísticas de la Liga</h2>
          <p className="text-sm text-white/60" role="status">
            Cargando datos...
          </p>
        </div>
        <div className={cn(panel, 'h-40 animate-pulse motion-reduce:animate-none')} aria-hidden="true" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn(panel, 'h-28 animate-pulse motion-reduce:animate-none')} />
          ))}
        </div>
      </div>
    )
  }

  const failed = [tournaments, teams, players].find((q) => q.isError)
  if (failed) return <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />

  const allTeams = teams.data?.data ?? []
  const activeTeams = allTeams.filter((t) => t.is_active).length
  const playerCount = players.data?.total ?? 0
  const pendingPlayers = players.data?.pending ?? 0
  const tournamentCount = tournaments.data?.data.length ?? 0
  const recentTeams = [...allTeams].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  const upcoming = (upcomingMatches.data?.data ?? []).slice(0, 5)
  const top = (standings.data?.data ?? []).slice(0, 5)
  const pendingRequests = (requests.data?.data ?? []).filter((r) => r.status === 'pending').length
  const overdue = progress.data?.overdue ?? 0
  // Matches still to play that are neither finished nor overdue.
  const remaining = progress.data ? progress.data.total - progress.data.finished - overdue : 0

  const attention = [
    pendingRequests > 0 && { text: `${plural(pendingRequests, 'solicitud de jugador pendiente', 'solicitudes de jugadores pendientes')} de revisar.`, to: '/liga-admin/solicitudes', cta: 'Revisar solicitudes' },
    pendingPlayers > 0 && { text: `${plural(pendingPlayers, 'jugador pendiente', 'jugadores pendientes')} de verificar.`, to: '/liga-admin/verificacion', cta: 'Ir a verificación' },
    overdue > 0 && { text: `${plural(overdue, 'partido con fecha pasada sigue', 'partidos con fecha pasada siguen')} sin resultado.`, to: '/liga-admin/resultados', cta: 'Capturar resultados' },
    activeTournament && progress.data?.total === 0 && { text: 'El torneo activo aún no tiene partidos.', to: '/liga-admin/calendario', cta: 'Ir al calendario' },
    activeTournament && upcoming.length === 0 && remaining > 0 && { text: 'No hay partidos programados en las próximas fechas.', to: '/liga-admin/calendario', cta: 'Ir al calendario' },
  ].filter((a): a is { text: string; to: string; cta: string } => !!a)

  return (
    <section aria-labelledby="home-title" className="space-y-6">
      <div>
        <h2 id="home-title" className="text-xl font-bold text-white sm:text-2xl">
          Estadísticas de la Liga
        </h2>
        <p className="text-sm text-white/60">Resumen de actividad y participación</p>
      </div>

      {activeTournament ? <TournamentHero tournament={activeTournament} progress={progress.data} /> : <NoTournament />}

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Kpi label="Equipos" value={activeTeams} hint={activeTeams === allTeams.length ? 'Activos' : `Activos de ${allTeams.length}`} icon={Shield} />
        <Kpi label="Jugadores" value={playerCount} hint={pendingPlayers > 0 ? `${pendingPlayers} por verificar` : 'Registrados'} icon={Users} />
        <Kpi label="Partidos" value={matchCount.total} hint="En todos los torneos" icon={CalendarDays} />
        <Kpi label="Torneos" value={tournamentCount} hint={activeTournament ? '1 activo' : 'Ninguno activo'} icon={Trophy} />
      </div>

      <Panel title="Pendientes" icon={AlertTriangle}>
        {attention.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-white/70">
            <CheckCircle2 className="size-4 text-gol-300" aria-hidden="true" />
            Todo en orden: no hay solicitudes, verificaciones ni resultados pendientes.
          </p>
        ) : (
          <ul className="space-y-2">
            {attention.map((a) => (
              <li key={a.to} className="flex flex-col gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm text-white/80">
                  <AlertTriangle className="size-4 shrink-0 text-amber-300" aria-hidden="true" />
                  {a.text}
                </span>
                <Link to={a.to} className="text-xs font-medium text-amber-200 hover:text-amber-100">
                  {a.cta}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Próximos Partidos" icon={CalendarDays} link={{ to: '/liga-admin/calendario', label: 'Calendario' }}>
          {upcoming.length > 0 ? (
            <ul className="divide-y divide-white/10">
              {upcoming.map((match) => (
                <UpcomingRow key={match.id} match={match} />
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-white/50">No hay partidos programados</p>
          )}
        </Panel>

        <Panel title="Posiciones Actuales" icon={ListOrdered} link={{ to: '/liga-admin/tabla', label: 'Tabla completa' }}>
          {top.length > 0 ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Top 5 equipos</caption>
              <thead>
                <tr className="text-xs text-white/50">
                  <th scope="col" className="w-8 pb-2 text-left font-medium">
                    #
                  </th>
                  <th scope="col" className="pb-2 text-left font-medium">
                    Equipo
                  </th>
                  <th scope="col" className="pb-2 text-center font-medium" title="Partidos jugados">
                    PJ
                  </th>
                  <th scope="col" className="pb-2 text-center font-medium" title="Diferencia de goles">
                    DG
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium" title="Puntos">
                    Pts
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {top.map((s) => (
                  <tr key={s.team_id}>
                    <td className={cn('py-2.5 font-bold tabular-nums', s.position === 1 ? 'text-gol-300' : 'text-white/60')}>{s.position}</td>
                    <td className="py-2.5">
                      <span className="flex min-w-0 items-center gap-2">
                        <Crest name={s.team_name} logo={s.team_logo} />
                        <span className="truncate font-medium text-white">{s.team_name}</span>
                      </span>
                    </td>
                    <td className="py-2.5 text-center tabular-nums text-white/70">{s.matches_played}</td>
                    <td className="py-2.5 text-center tabular-nums text-white/70">{s.goal_difference > 0 ? `+${s.goal_difference}` : s.goal_difference}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums text-white">{s.points} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="py-6 text-center text-sm text-white/50">{activeTournament ? 'Aún no hay posiciones' : 'Sin torneo activo'}</p>
          )}
        </Panel>
      </div>

      <Panel title="Equipos Recientes" icon={Shield} link={{ to: '/liga-admin/equipos', label: 'Ver equipos' }}>
        {recentTeams.length > 0 ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentTeams.map((team) => (
              <li key={team.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <Crest name={team.name} logo={team.logo} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{team.name}</p>
                  <p className="text-xs text-white/50">Registrado el {day(team.created_at)}</p>
                </div>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    team.is_active ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-white/15 bg-white/5 text-white/60',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', team.is_active ? 'bg-gol-400' : 'bg-white/40')} aria-hidden="true" />
                  {team.is_active ? 'Activo' : 'Inactivo'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-white/50">No hay equipos registrados</p>
        )}
      </Panel>
    </section>
  )
}
