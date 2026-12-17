import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Clock, Hand, PlayCircle, Sparkles, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { QueryState, EmptyState } from '@/components/states'
import { cn } from '@/lib/utils'

import { useLeagueTournaments } from '@/features/leagues/api'
import { useTeamsByLeague, useTournamentMatches } from './api'
import { FixtureWizard } from './fixture-wizard'
import { ManualRoundDialog } from './components/manual-round-dialog'
import type { Match } from './types'

interface FixturesPageProps {
  leagueId: string
}

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

const roundsLabel: Record<number, string> = { 1: 'Una vuelta', 2: 'Ida y vuelta', 3: 'Tres vueltas', 4: 'Cuatro vueltas' }

const shortDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' })

interface RoundSummary {
  round: number
  matches: number
  finished: number
  unpublished: number
  from?: string
  to?: string
  byeTeamIds: string[]
}

/** Regular-phase matches grouped by round, in round order. Cancelled matches don't count. */
function summarizeRounds(matches: Match[]): RoundSummary[] {
  const rounds = new Map<number, RoundSummary>()
  for (const m of matches) {
    if (m.phase !== 'regular' || m.round == null || m.status === 'cancelled') continue
    const r = rounds.get(m.round) ?? { round: m.round, matches: 0, finished: 0, unpublished: 0, byeTeamIds: [] }
    r.matches++
    if (m.status === 'finished') r.finished++
    if (!m.is_published) r.unpublished++
    const day = m.match_date?.slice(0, 10)
    if (day) {
      if (!r.from || day < r.from) r.from = day
      if (!r.to || day > r.to) r.to = day
    }
    if (m.bye_team_id && !r.byeTeamIds.includes(m.bye_team_id)) r.byeTeamIds.push(m.bye_team_id)
    rounds.set(m.round, r)
  }
  return [...rounds.values()].sort((a, b) => a.round - b.round)
}

/** Today's calendar day (local), to compare with match days. */
function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const roundStatus = (r: RoundSummary): { label: string; icon: LucideIcon; className: string } =>
  r.finished === r.matches
    ? { label: 'Completa', icon: CheckCircle2, className: 'border-gol-400/30 bg-gol-400/10 text-gol-300' }
    : r.to && r.to < today()
      ? { label: 'Falta resultado', icon: AlertTriangle, className: 'border-amber-400/30 bg-amber-400/10 text-amber-200' }
      : r.finished > 0
      ? { label: 'En juego', icon: PlayCircle, className: 'border-sky-400/30 bg-sky-400/10 text-sky-200' }
      : { label: 'Por jugar', icon: Clock, className: 'border-white/15 bg-white/5 text-white/70' }

function ModeCard({ icon: Icon, title, description, facts, action }: { icon: LucideIcon; title: string; description: string; facts?: ReactNode; action: ReactNode }) {
  return (
    <div className={cn(panel, 'flex flex-col gap-4 p-4 sm:p-5')}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gol-400/10 text-gol-300">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-semibold text-white">{title}</h2>
          <p className="text-sm text-white/60">{description}</p>
        </div>
      </div>
      {facts}
      <div className="mt-auto">{action}</div>
    </div>
  )
}

function RoundsList({ tournamentId, tournamentName, teamName }: { tournamentId: string; tournamentName: string; teamName: (id: string) => string | undefined }) {
  const matches = useTournamentMatches(tournamentId)
  const rounds = useMemo(() => summarizeRounds(matches.data?.data ?? []), [matches.data])
  const finishedRounds = rounds.filter((r) => r.finished === r.matches).length

  return (
    <section aria-labelledby="rounds-title" className={cn(panel, 'p-4 sm:p-5')}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="rounds-title" className="text-base font-semibold text-white">
            Jornadas de {tournamentName}
          </h2>
          {rounds.length > 0 && (
            <p className="text-xs text-white/55">
              {rounds.length} {rounds.length === 1 ? 'jornada' : 'jornadas'} · {finishedRounds} {finishedRounds === 1 ? 'completa' : 'completas'}
            </p>
          )}
        </div>
        <Link to="/liga-admin/calendario" className="inline-flex items-center gap-1 text-xs text-gol-300 hover:text-gol-200">
          Editar en el calendario <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {matches.isPending ? (
        <p className="py-6 text-center text-sm text-white/50" role="status">
          Cargando jornadas…
        </p>
      ) : matches.isError ? (
        <p className="py-6 text-center text-sm text-white/50">No se pudieron cargar las jornadas</p>
      ) : rounds.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/15 py-8 text-center text-sm text-white/60">
          Este torneo aún no tiene jornadas. Genéralas automáticamente o arma una en modo manual.
        </p>
      ) : (
        <ul className="divide-y divide-white/10">
          {rounds.map((r) => {
            const status = roundStatus(r)
            const StatusIcon = status.icon
            const pct = Math.round((r.finished / r.matches) * 100)
            const resting = r.byeTeamIds.map(teamName).filter(Boolean).join(', ')
            return (
              <li key={r.round} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3">
                <span className="flex size-11 flex-col items-center justify-center rounded-xl border border-white/10 bg-white/5 leading-none">
                  <span className="text-[9px] uppercase text-white/50">Jor.</span>
                  <span className="font-display text-lg font-extrabold tabular-nums text-white">{r.round}</span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">
                    Jornada {r.round}
                    {r.from && (
                      <span className="font-normal text-white/55"> · {r.from === r.to ? shortDay(r.from) : `${shortDay(r.from)} – ${shortDay(r.to!)}`}</span>
                    )}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10 sm:w-40" aria-hidden="true">
                      <div className="h-full rounded-full bg-gol-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="whitespace-nowrap text-xs tabular-nums text-white/60">
                      {r.finished}/{r.matches} jugados
                    </span>
                  </div>
                  {(resting || r.unpublished > 0) && (
                    <p className="mt-1 text-xs text-white/50">
                      {[resting && `Descansa: ${resting}`, r.unpublished > 0 && `${r.unpublished} sin publicar`].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium', status.className)}>
                  <StatusIcon className="size-3" aria-hidden="true" />
                  {status.label}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/**
 * Fixtures management page for league admins: generate every round at once
 * or build one by hand, and see the rounds the tournament already has.
 */
export function FixturesPage({ leagueId }: FixturesPageProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isManualOpen, setIsManualOpen] = useState(false)
  const [picked, setPicked] = useState('')

  const tournaments = useLeagueTournaments(leagueId)
  const teams = useTeamsByLeague(leagueId)

  // Filter active teams from the current tournament (if selected)
  const getActiveTeams = useMemo(() => {
    return (tournamentId?: string) => {
      if (!teams.data?.data) return []
      return teams.data.data
        .filter((team) => team.is_active)
        .filter((team) => !tournamentId || !team.tournament_id || team.tournament_id === tournamentId)
    }
  }, [teams.data])

  const active = [...(tournaments.data?.data ?? [])].filter((t) => t.is_active).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const current = active.find((t) => t.id === picked) ?? active[0]
  const teamName = (id: string) => teams.data?.data.find((t) => t.id === id)?.name
  const isLeagueFormat = current?.tournament_format !== 'knockout'

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Generador de Jornadas</h1>
          <p className="text-sm text-white/60">Genera automáticamente el calendario completo de partidos para el torneo</p>
        </div>
        {active.length > 1 && current && (
          <Select value={current.id} onValueChange={setPicked}>
            <SelectTrigger aria-label="Torneo" className="h-10 w-full border-white/15 bg-white/5 text-white md:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-slate-900">
              {active.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-white">
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ModeCard
          icon={Sparkles}
          title="Automático"
          description="Crea todas las jornadas de una vez: todos contra todos, con fechas, horarios y canchas."
          facts={
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
                <dt className="text-xs text-white/55">Equipos activos</dt>
                <dd className="mt-0.5 text-lg font-bold tabular-nums text-white">{getActiveTeams(current?.id).length}</dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
                <dt className="text-xs text-white/55">{current && isLeagueFormat ? 'Formato' : 'Torneos activos'}</dt>
                <dd className="mt-0.5 truncate text-lg font-bold text-white">
                  {current && isLeagueFormat ? (roundsLabel[current.rounds_per_season] ?? `${current.rounds_per_season} vueltas`) : active.length}
                </dd>
              </div>
            </dl>
          }
          action={
            <Button onClick={() => setIsDialogOpen(true)} className="h-10 w-full border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <CalendarDays className="size-4" aria-hidden="true" />
              Generar Jornadas
            </Button>
          }
        />
        <ModeCard
          icon={Hand}
          title="Manual"
          description="Arma una jornada partido por partido, eligiendo tú los cruces. Útil para ajustes o jornadas especiales."
          action={
            <Button variant="outline" onClick={() => setIsManualOpen(true)} className="h-10 w-full border-white/15 bg-white/5 text-white hover:bg-white/10">
              <Hand className="size-4" aria-hidden="true" />
              Modo Manual
            </Button>
          }
        />
      </div>

      {current ? (
        <RoundsList tournamentId={current.id} tournamentName={current.name} teamName={teamName} />
      ) : (
        tournaments.data && (
          <p className={cn(panel, 'p-5 text-center text-sm text-white/60')}>
            No hay un torneo activo. <Link to="/liga-admin/torneos" className="text-gol-300 hover:text-gol-200">Ve a Torneos</Link> para crear o activar uno.
          </p>
        )
      )}

      <ManualRoundDialog
        open={isManualOpen}
        onOpenChange={setIsManualOpen}
        tournaments={tournaments.data?.data ?? []}
        getActiveTeams={getActiveTeams}
        leagueId={leagueId}
      />

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-white/10 bg-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm text-white md:text-lg">
              <CalendarDays className="h-4 w-4 text-gol-400 md:h-5 md:w-5" aria-hidden="true" />
              Generar Jornadas
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-400 md:text-sm">
              El algoritmo de round-robin generará automáticamente el calendario para tu torneo.
            </DialogDescription>
          </DialogHeader>

          <QueryState
            query={tournaments}
            isEmpty={(res) => res.data.length === 0}
            empty={
              <EmptyState
                title="Sin torneos"
                description="Crea un torneo antes de generar fixtures."
              />
            }
          >
            {(res) => (
              <QueryState
                query={teams}
                isEmpty={(res) => res.data.length === 0}
                empty={
                  <EmptyState
                    title="Sin equipos"
                    description="Registra equipos antes de generar fixtures."
                  />
                }
              >
                {() => (
                  <FixtureWizard
                    tournaments={res.data}
                    getActiveTeams={getActiveTeams}
                    onSuccess={() => setIsDialogOpen(false)}
                  />
                )}
              </QueryState>
            )}
          </QueryState>
        </DialogContent>
      </Dialog>
    </section>
  )
}
