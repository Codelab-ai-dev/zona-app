import { useQueries } from '@tanstack/react-query'
import { AlertCircle, AlertTriangle, CalendarDays, CheckCircle2, ChevronRight, Clock, MapPin, Shield, Trophy, X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useLeagueTournaments } from '@/features/leagues/api'
import { api } from '@/lib/api/client'

import { matchKeys } from './api'
import { isOverdue, todayKey } from './components/calendar-dates'
import { Crest, Pill } from './components/match-card'
import { MatchResultDialog } from './components/match-result-dialog'
import type { MatchWithRelations } from './types'

interface ResultsPageProps {
  leagueId: string
}

const TRIGGER = 'h-10 w-full border-white/15 bg-white/5 px-3 text-sm text-white sm:w-52'
const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

const dayLabel = (date: string) =>
  new Date(date).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '')
    .replace(/^./, (c) => c.toUpperCase())

type Group = { id: 'overdue' | 'today' | 'upcoming'; title: string; hint: string; matches: MatchWithRelations[] }

function ResultRow({ match, tournament, onPick, overdue }: { match: MatchWithRelations; tournament?: string; onPick: () => void; overdue: boolean }) {
  const live = match.status === 'in_progress'
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`Registrar resultado: ${match.home_team_name} vs ${match.away_team_name}`}
      className="group grid w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gol-400 md:grid-cols-[7.5rem_minmax(0,1fr)_auto] md:items-center md:gap-4"
    >
      <span className="flex items-center gap-2 text-xs text-white/60 md:flex-col md:items-start md:gap-0.5">
        <span className="font-medium text-white/90">{dayLabel(match.match_date)}</span>
        <span className="flex items-center gap-1 font-display text-sm tabular-nums text-white">
          <Clock className="size-3 text-white/40" aria-hidden="true" />
          {match.match_time ? match.match_time.slice(0, 5) : 'Sin hora'}
        </span>
        {match.field_number && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" aria-hidden="true" />
            Campo {match.field_number}
          </span>
        )}
      </span>

      <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <span className="flex min-w-0 flex-col items-center gap-1.5">
          <Crest name={match.home_team_name} logo={match.home_team_logo} />
          <span className="line-clamp-2 break-words text-center text-sm font-medium text-white">{match.home_team_name}</span>
        </span>
        <span className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-semibold uppercase text-white/50">vs</span>
        <span className="flex min-w-0 flex-col items-center gap-1.5">
          <Crest name={match.away_team_name} logo={match.away_team_logo} />
          <span className="line-clamp-2 break-words text-center text-sm font-medium text-white">{match.away_team_name}</span>
        </span>
      </span>

      <span className="flex flex-wrap items-center justify-between gap-2 md:flex-nowrap md:justify-end">
        <span className="flex flex-wrap items-center gap-1.5">
          {tournament && <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-white/60">{tournament}</span>}
          {match.round !== undefined && <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-white/60">J{match.round}</span>}
          {live ? <Pill tone="gol">En Juego</Pill> : overdue ? <Pill tone="amber">Falta resultado</Pill> : <Pill tone="sky">Programado</Pill>}
        </span>
        <span className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg bg-gol-400 px-3 text-xs font-semibold text-slate-950 transition-colors group-hover:bg-gol-300">
          Registrar
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </span>
      </span>
    </button>
  )
}

/**
 * "Resultados" tab of the original dashboard (Captura de Resultados): the
 * scheduled and in-progress matches of every tournament of the league, with
 * filters, to register their result.
 */
export function ResultsPage({ leagueId }: ResultsPageProps) {
  const tournaments = useLeagueTournaments(leagueId)
  const list = tournaments.data?.data
  const queries = useQueries({
    queries: (list ?? []).map((t) => ({
      queryKey: matchKeys.byTournament(t.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.list<MatchWithRelations>(`/tournaments/${t.id}/matches`, { limit: 1000 }, { signal }),
    })),
  })
  const [tournamentFilter, setTournamentFilter] = useState('all')
  const [roundFilter, setRoundFilter] = useState('all')
  const [teamFilter, setTeamFilter] = useState('all')
  const [selected, setSelected] = useState<MatchWithRelations | null>(null)
  const [savedOpen, setSavedOpen] = useState(false)

  const names = useMemo(() => new Map((list ?? []).map((t) => [t.id, t.name])), [list])
  const pending = useMemo(
    () =>
      queries
        .flatMap((q) => q.data?.data ?? [])
        .filter((m) => m.status === 'scheduled' || m.status === 'in_progress')
        .sort((a, b) => a.match_date.localeCompare(b.match_date) || (a.match_time ?? '').localeCompare(b.match_time ?? '')),
    [queries],
  )

  const inTournament = pending.filter((m) => tournamentFilter === 'all' || m.tournament_id === tournamentFilter)
  const rounds = [...new Set(inTournament.map((m) => m.round).filter((r): r is number => r !== undefined))].sort((a, b) => a - b)
  const teams = [...new Map(inTournament.flatMap((m) => [[m.home_team_id, m.home_team_name], [m.away_team_id, m.away_team_name]] as const)).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const filtered = inTournament
    .filter((m) => roundFilter === 'all' || m.round === Number(roundFilter))
    .filter((m) => teamFilter === 'all' || m.home_team_id === teamFilter || m.away_team_id === teamFilter)
  const tournamentOptions = (list ?? []).filter((t) => pending.some((m) => m.tournament_id === t.id))
  const hasFilters = tournamentFilter !== 'all' || roundFilter !== 'all' || teamFilter !== 'all'
  const clear = () => {
    setTournamentFilter('all')
    setRoundFilter('all')
    setTeamFilter('all')
  }

  const today = todayKey()
  const groups: Group[] = (
    [
      { id: 'overdue', title: 'Atrasados', hint: 'Ya pasó su fecha y siguen sin resultado.', matches: filtered.filter((m) => isOverdue(m, today)) },
      { id: 'today', title: 'Hoy', hint: 'Partidos programados para hoy.', matches: filtered.filter((m) => m.match_date.slice(0, 10) === today) },
      { id: 'upcoming', title: 'Próximos', hint: 'Se capturan cuando se jueguen.', matches: filtered.filter((m) => m.match_date.slice(0, 10) > today) },
    ] satisfies Group[]
  ).filter((g) => g.matches.length > 0)
  const overdueCount = pending.filter((m) => isOverdue(m, today)).length
  const todayCount = pending.filter((m) => m.match_date.slice(0, 10) === today).length
  const liveCount = pending.filter((m) => m.status === 'in_progress').length
  const showTournament = tournamentOptions.length > 1

  if (tournaments.isPending || queries.some((q) => q.isPending)) return <LoadingState label="Cargando partidos..." />
  if (tournaments.isError || queries.some((q) => q.isError)) {
    return (
      <div role="alert" className={`${panel} p-6 text-center text-sm text-red-300`}>
        No se pudieron cargar los partidos.
        <Button variant="outline" size="sm" className="ml-3" onClick={() => { void tournaments.refetch(); queries.forEach((q) => void q.refetch()) }}>Reintentar</Button>
      </div>
    )
  }

  return (
    <section className="space-y-6 pb-8">
      <header>
        <h1 className="text-xl font-bold text-white sm:text-2xl">Captura de Resultados</h1>
        <p className="mt-0.5 text-sm text-white/60">Selecciona un partido para registrar su resultado</p>
      </header>

      {pending.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Por capturar</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-white">{pending.length}</dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Atrasados</dt>
            <dd className="mt-1 flex items-center gap-2">
              <span className={`font-display text-2xl font-bold ${overdueCount > 0 ? 'text-amber-200' : 'text-white'}`}>{overdueCount}</span>
              {overdueCount > 0 && <AlertTriangle className="size-4 text-amber-300" aria-hidden="true" />}
            </dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Hoy</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-white">{todayCount}</dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">En juego</dt>
            <dd className={`mt-1 font-display text-2xl font-bold ${liveCount > 0 ? 'text-gol-300' : 'text-white'}`}>{liveCount}</dd>
          </div>
        </dl>
      )}

      {pending.length > 0 && (
        <div role="group" aria-label="Filtrar partidos" className={`${panel} flex flex-col gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-center`}>
          {tournamentOptions.length > 1 && (
            <Select value={tournamentFilter} onValueChange={(v) => { setTournamentFilter(v); setRoundFilter('all'); setTeamFilter('all') }}>
              <SelectTrigger aria-label="Torneo" className={TRIGGER}><SelectValue placeholder="Torneo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all"><Trophy className="h-3 w-3 text-white/50" aria-hidden="true" />Todos los torneos</SelectItem>
                {tournamentOptions.map((t) => (
                  <SelectItem key={t.id} value={t.id}><Trophy className="h-3 w-3 text-gol-400" aria-hidden="true" />{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={roundFilter} onValueChange={setRoundFilter}>
            <SelectTrigger aria-label="Jornada" className={TRIGGER}><SelectValue placeholder="Jornada" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all"><CalendarDays className="h-3 w-3 text-white/50" aria-hidden="true" />Todas las jornadas</SelectItem>
              {rounds.map((r) => (
                <SelectItem key={r} value={String(r)}><CalendarDays className="h-3 w-3 text-gol-400" aria-hidden="true" />Jornada {r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={teamFilter} onValueChange={setTeamFilter}>
            <SelectTrigger aria-label="Equipo" className={TRIGGER}><SelectValue placeholder="Equipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all"><Shield className="h-3 w-3 text-white/50" aria-hidden="true" />Todos los equipos</SelectItem>
              {teams.map((t) => (
                <SelectItem key={t.id} value={t.id}><Shield className="h-3 w-3 text-gol-400" aria-hidden="true" />{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button size="sm" variant="ghost" onClick={clear} className="h-10 text-white/70 hover:bg-white/10 hover:text-white">
              <X className="mr-1 size-4" aria-hidden="true" />
              Limpiar filtros
            </Button>
          )}
        </div>
      )}

      {pending.length === 0 ? (
        <div className={`${panel} p-8 text-center`}>
          <CheckCircle2 className="mx-auto mb-3 size-10 text-gol-400/70" aria-hidden="true" />
          <h2 className="mb-1 text-sm font-medium text-white">No hay partidos disponibles</h2>
          <p className="text-sm text-white/60">No hay partidos programados o en progreso</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`${panel} p-8 text-center`}>
          <AlertCircle className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          <h2 className="mb-1 text-sm font-medium text-white">No hay partidos con estos filtros</h2>
          <p className="mb-4 text-sm text-white/60">Prueba con otros filtros o limpia los actuales</p>
          <Button variant="ghost" size="sm" onClick={clear} className="border border-white/15 text-white/80 hover:bg-white/10 hover:text-white">Limpiar filtros</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section
              key={g.id}
              aria-labelledby={`results-${g.id}`}
              className={`${panel} overflow-hidden ${g.id === 'overdue' ? 'border-amber-400/25' : ''}`}
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div className="min-w-0">
                  <h2 id={`results-${g.id}`} className="flex items-center gap-2 text-base font-semibold text-white">
                    {g.id === 'overdue' && <AlertTriangle className="size-4 text-amber-300" aria-hidden="true" />}
                    {g.title}
                  </h2>
                  <p className="text-xs text-white/60">{g.hint}</p>
                </div>
                <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-xs text-white/70">
                  {g.matches.length} {g.matches.length === 1 ? 'partido' : 'partidos'}
                </span>
              </div>
              <ul className="divide-y divide-white/5">
                {g.matches.map((m) => (
                  <li key={m.id}>
                    <ResultRow
                      match={m}
                      tournament={showTournament ? names.get(m.tournament_id) : undefined}
                      overdue={g.id === 'overdue'}
                      onPick={() => setSelected(m)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {selected && (
        <MatchResultDialog
          match={selected}
          leagueId={leagueId}
          open
          onOpenChange={() => setSelected(null)}
          onSaved={() => {
            setSelected(null)
            setSavedOpen(true)
          }}
        />
      )}

      <Dialog open={savedOpen} onOpenChange={setSavedOpen}>
        <DialogContent className="border-white/10 bg-slate-900 text-white">
          <DialogHeader>
            <div className="mb-4 flex items-center justify-center">
              <div className="rounded-full border border-gol-400/40 bg-gol-400/15 p-3"><CheckCircle2 className="h-8 w-8 text-gol-300" aria-hidden="true" /></div>
            </div>
            <DialogTitle className="text-center text-xl text-white">¡Resultado Guardado!</DialogTitle>
            <DialogDescription className="text-center text-white/60">
              El resultado del partido se ha registrado exitosamente. Las estadísticas se actualizarán automáticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center pt-4"><Button onClick={() => setSavedOpen(false)} className="bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">Continuar</Button></div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
