import { BarChart3, ClipboardList, Shirt, Swords } from 'lucide-react'
import { useParams } from 'react-router'

import { QueryState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/features/leagues/leagues-page'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils'

import { usePublicLeague, useTeam, useTeamCoachingStaff, useTeamPlayerStats, useTeamStats } from '../api'
import { Crest, PageHero, PublicPage, SectionHeading, panelClass } from './public-shell'
import { TeamAdminActions } from './team-admin-actions'
import { TeamMatches } from './team-matches'
import { TeamPlayersTable } from './team-players-table'

const muted = 'text-sm text-slate-400'
const panel = `${panelClass} p-4 md:p-6`

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>()
  const team = useTeam(teamId)
  const players = useTeamPlayerStats(teamId)
  const coachingStaff = useTeamCoachingStaff(teamId)
  const stats = useTeamStats(teamId)
  const league = usePublicLeague(team.data?.league_id)

  return (
    <PublicPage trail={league.data ? [{ to: `/liga/${league.data.slug}`, label: league.data.name }] : undefined}>
      {!team.data && <h1 className="sr-only">Equipo</h1>}
      <QueryState query={team} loadingLabel="Cargando equipo…">
        {(teamData) => (
          <div className="space-y-6 md:space-y-8">
            <PageHero
              crest={<Crest name={teamData.name} logo={teamData.logo} solid={false} className="size-16 rounded-full md:size-24" />}
              eyebrow={
                <span className="flex flex-wrap items-center gap-2">
                  {league.data && <span>{league.data.name}</span>}
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2 py-px text-[11px] font-medium',
                      teamData.is_active ? 'border-gol-400/40 bg-gol-400/10 text-gol-300' : 'border-red-500/30 bg-red-500/10 text-red-300',
                    )}
                  >
                    {teamData.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </span>
              }
              title={teamData.name}
              aside={<TeamAdminActions team={teamData} />}
            >
              {teamData.description && <p className="line-clamp-2 max-w-xl">{teamData.description}</p>}
            </PageHero>

            <section aria-labelledby="team-stats-title" className={panel}>
              <SectionHeading id="team-stats-title" icon={<BarChart3 />}>Estadísticas</SectionHeading>
              {stats.isError && stats.error instanceof ApiError && stats.error.status === 404 ? (
                <p className={muted}>Aún no hay estadísticas para este equipo.</p>
              ) : (
                <QueryState query={stats} loadingLabel="Cargando estadísticas…">
                  {(s) => <TeamRecord s={s} />}
                </QueryState>
              )}
            </section>

            <div className="grid gap-6 md:gap-8 lg:grid-cols-[1.6fr_1fr]">
              <section aria-labelledby="team-players-title" className={panel}>
                <SectionHeading id="team-players-title" icon={<Shirt />} count={players.data?.data.length}>Jugadores</SectionHeading>
                <TeamPlayersTable teamId={teamData.id} />
              </section>

              <div className="space-y-6 md:space-y-8">
                <section aria-labelledby="team-matches-title" className={panel}>
                  <SectionHeading id="team-matches-title" icon={<Swords />}>Partidos Recientes</SectionHeading>
                  <TeamMatches team={teamData} />
                </section>

                <section aria-labelledby="team-staff-title" className={panel}>
                  <SectionHeading id="team-staff-title" icon={<ClipboardList />}>Cuerpo Técnico</SectionHeading>
                  <QueryState
                    query={coachingStaff}
                    loadingLabel="Cargando cuerpo técnico…"
                    isEmpty={(res) => res.data.length === 0}
                    empty={<p className={muted}>Aún no hay cuerpo técnico registrado.</p>}
                  >
                    {(res) => (
                      <ul className="space-y-2">
                        {res.data.map((staff) => (
                          <li key={staff.id} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                            <Avatar className="size-10 shrink-0 border border-slate-700">
                              {staff.photo && <AvatarImage src={staff.photo} alt="" />}
                              <AvatarFallback className="bg-slate-800 text-xs text-gol-300" aria-hidden="true">{initials(staff.name)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-white">{staff.name}</p>
                              <p className="text-xs text-gol-300">{staff.role || 'Staff'}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </QueryState>
                </section>
              </div>
            </div>
          </div>
        )}
      </QueryState>
    </PublicPage>
  )
}

type RecordStats = { matches_played: number; matches_won: number; matches_drawn: number; matches_lost: number; goals_for: number; goals_against: number; goal_difference: number; points: number; points_adjustment: number }

/** Points up front, the G/E/P split as a bar (with numbers, never color alone), then goals. */
function TeamRecord({ s }: { s: RecordStats }) {
  const total = Math.max(s.matches_played, 1)
  const bar = [
    { n: s.matches_won, cls: 'bg-gol-400' },
    { n: s.matches_drawn, cls: 'bg-slate-500' },
    { n: s.matches_lost, cls: 'bg-red-500' },
  ]
  return (
    <dl className="grid gap-4 lg:grid-cols-[auto_1.3fr_1fr] lg:items-center lg:gap-6">
      <div className="grid grid-cols-2 gap-3">
        <Big label="Puntos" value={s.points + s.points_adjustment} accent />
        <Big label="Partidos" value={s.matches_played} />
      </div>
      <div>
        <div className="grid grid-cols-3 gap-2">
          <Small label="Victorias" value={s.matches_won} dot="bg-gol-400" />
          <Small label="Empates" value={s.matches_drawn} dot="bg-slate-500" />
          <Small label="Derrotas" value={s.matches_lost} dot="bg-red-500" />
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
          {bar.map((b, i) => (b.n > 0 ? <div key={i} className={b.cls} style={{ width: `${(b.n / total) * 100}%` }} /> : null))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Small label="Goles a favor" value={s.goals_for} />
        <Small label="Goles en contra" value={s.goals_against} />
        <Small label="Diferencia de goles" value={s.goal_difference} tone={s.goal_difference > 0 ? 'text-gol-300' : s.goal_difference < 0 ? 'text-red-400' : undefined} />
      </div>
    </dl>
  )
}

function Big({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={cn('flex min-w-24 flex-col-reverse justify-center rounded-2xl border px-5 py-3 text-center', accent ? 'border-gol-400/30 bg-gol-400/10' : 'border-slate-800 bg-slate-950/40')}>
      <dt className={cn('text-[11px] uppercase tracking-wide', accent ? 'text-gol-300/80' : 'text-slate-500')}>{label}</dt>
      <dd className={cn('tabular font-display text-3xl font-extrabold', accent ? 'text-gol-300' : 'text-white')}>{value}</dd>
    </div>
  )
}

function Small({ label, value, tone, dot }: { label: string; value: number; tone?: string; dot?: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end rounded-xl border border-slate-800 bg-slate-950/40 px-1.5 py-2 text-center">
      <dt className="flex items-center justify-center gap-1 text-[10px] leading-tight text-slate-500 md:text-[11px]">
        {dot && <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', dot)} />}
        {label}
      </dt>
      <dd className={cn('tabular font-display text-lg font-bold', tone ?? 'text-white')}>{value}</dd>
    </div>
  )
}
