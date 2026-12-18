import { CalendarDays, Edit, GitFork, LayoutGrid, Loader2, Lock, Plus, Power, RotateCcw, ShieldCheck, Trash2, Trophy, Unlock, UserCheck, Users, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { ErrorState, LoadingState } from '@/components/states'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { useDeleteTournament, useTournamentProgress, useTournaments, useUpdateTournament } from '../api'
import type { Tournament } from '../types'
import { TournamentForm } from './tournament-form'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

/** Date-only values are calendar days: read and shown in UTC so the timezone never shifts them. */
const toDay = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`)
const shortDate = (value: string) => toDay(value).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const formatLabel: Record<Tournament['tournament_format'], string> = {
  league: 'Liga',
  knockout: 'Eliminación',
  group_knockout: 'Grupos + Eliminación',
}
const formatIcon: Record<Tournament['tournament_format'], LucideIcon> = { league: Trophy, knockout: GitFork, group_knockout: LayoutGrid }

const roundsLabel: Record<number, string> = { 1: 'Una vuelta', 2: 'Ida y vuelta', 3: 'Tres vueltas', 4: 'Cuatro vueltas' }

type Phase = 'upcoming' | 'running' | 'over'

/** Where today falls in the tournament's dates, plus how much of that time has passed. */
function timeline(t: Tournament, now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const start = toDay(t.start_date).getTime()
  const end = toDay(t.end_date).getTime()
  const phase: Phase = today < start ? 'upcoming' : today > end ? 'over' : 'running'
  const pct = end > start ? Math.min(100, Math.max(0, Math.round(((today - start) / (end - start)) * 100))) : phase === 'over' ? 100 : 0
  const days = Math.round((start - today) / 86_400_000)
  return { phase, pct, days }
}

const phaseText = (t: Tournament) => {
  const { phase, days } = timeline(t)
  if (phase === 'upcoming') return days === 1 ? 'Empieza mañana' : `Empieza en ${days} días`
  if (phase === 'over') return 'Fechas concluidas'
  return 'En curso'
}

type Filter = 'all' | 'active' | 'inactive'

export function TournamentList({ leagueId }: { leagueId: string }) {
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const tournaments = useTournaments(leagueId)
  const all = tournaments.data?.data ?? []
  const active = all.filter((t) => t.is_active).length

  const visible = all
    .filter((t) => filter === 'all' || (filter === 'active') === t.is_active)
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.start_date.localeCompare(a.start_date))

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: all.length },
    { id: 'active', label: 'Activos', count: active },
    { id: 'inactive', label: 'Inactivos', count: all.length - active },
  ]

  return (
    <section aria-labelledby="tournaments-title" className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="tournaments-title" className="text-xl font-bold text-white sm:text-2xl">
            Gestión de Torneos
          </h2>
          <p className="text-sm text-white/60">
            {tournaments.data && all.length > 0 ? `${all.length} ${all.length === 1 ? 'torneo' : 'torneos'} · ${active} ${active === 1 ? 'activo' : 'activos'}` : 'Administra los torneos de tu liga'}
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="h-9 w-fit border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
          <Plus className="size-4" aria-hidden="true" />
          Nuevo Torneo
        </Button>
      </div>

      {showForm && <TournamentForm leagueId={leagueId} onClose={() => setShowForm(false)} />}

      {tournaments.isPending ? (
        <LoadingState label="Cargando torneos..." />
      ) : tournaments.isError ? (
        <ErrorState error={tournaments.error} onRetry={() => void tournaments.refetch()} />
      ) : all.length === 0 ? (
        <div className={cn(panel, 'flex flex-col items-center gap-2 border-dashed px-6 py-12 text-center')}>
          <span className="mb-1 flex size-12 items-center justify-center rounded-xl bg-gol-400/10 text-gol-300">
            <Trophy className="size-6" aria-hidden="true" />
          </span>
          <p className="font-semibold text-white">Sin torneos</p>
          <p className="text-sm text-white/60">Crea el primer torneo de la liga</p>
        </div>
      ) : (
        <div className="space-y-4">
          {all.length > 1 && (
            <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={filter === c.id}
                  aria-label={`${c.label} (${c.count})`}
                  onClick={() => setFilter(c.id)}
                  className={cn(
                    'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                    filter === c.id ? 'border-gol-400/50 bg-gol-400/15 font-medium text-white' : 'border-white/15 text-white/70 hover:border-white/30 hover:text-white',
                  )}
                >
                  {c.label}
                  <span className="text-xs tabular-nums text-white/50">{c.count}</span>
                </button>
              ))}
            </div>
          )}
          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/60">No hay torneos con este filtro</p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {visible.map((tournament) => (
                <li key={tournament.id}>
                  <TournamentCard tournament={tournament} leagueId={leagueId} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

function Rule({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/80">
      <Icon className="size-3.5 text-gol-300" aria-hidden="true" />
      {children}
    </li>
  )
}

const action = 'h-8 gap-1.5 rounded-lg border-white/15 bg-white/5 px-2.5 text-xs text-white/80 hover:bg-white/10 hover:text-white'

function TournamentCard({ tournament, leagueId }: { tournament: Tournament; leagueId: string }) {
  const [showEdit, setShowEdit] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const lastChange = useRef<'status' | 'registration'>('status')
  const update = useUpdateTournament(tournament.id, (t) =>
    lastChange.current === 'status'
      ? `Torneo ${t.is_active ? 'activado' : 'desactivado'} exitosamente`
      : `Registros ${t.registration_open ? 'abiertos' : 'cerrados'} exitosamente`,
  )
  const [confirmRegistration, setConfirmRegistration] = useState(false)
  const remove = useDeleteTournament()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const progress = useTournamentProgress(tournament.id)
  const time = timeline(tournament)
  const FormatIcon = formatIcon[tournament.tournament_format]
  const isKnockout = tournament.tournament_format !== 'league'
  const ages = [tournament.min_age && `desde ${tournament.min_age}`, tournament.max_age && `hasta ${tournament.max_age}`].filter(Boolean).join(' ')

  return (
    <>
      <article aria-label={tournament.name} className={cn(panel, 'relative flex h-full flex-col overflow-hidden', !tournament.is_active && 'opacity-85')}>
        {tournament.is_active && <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-x-0 top-0 h-24 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]" />}
        <div className="relative space-y-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-medium text-gol-300">
                <FormatIcon className="size-3.5" aria-hidden="true" />
                {formatLabel[tournament.tournament_format]}
              </p>
              <h3 className="mt-1 truncate font-display text-xl font-extrabold text-white">{tournament.name}</h3>
            </div>
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                tournament.is_active ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-white/15 bg-white/5 text-white/60',
              )}
            >
              <span className={cn('size-1.5 rounded-full', tournament.is_active ? 'bg-gol-400' : 'bg-white/40')} aria-hidden="true" />
              {tournament.is_active ? 'Activo' : 'Inactivo'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
              <p className="flex items-center gap-1.5 text-xs text-white/55">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {phaseText(tournament)}
              </p>
              <p className="mt-1 text-sm font-medium text-white">
                {shortDate(tournament.start_date)} – {shortDate(tournament.end_date)}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                <div className="h-full rounded-full bg-white/50" style={{ width: `${time.pct}%` }} />
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
              <p className="text-xs text-white/55">Partidos jugados</p>
              {progress.data ? (
                <>
                  <p className="mt-1 text-sm text-white">
                    <span className="font-bold tabular-nums">{progress.data.finished}</span>
                    <span className="text-white/60"> de {progress.data.total}</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                    <div className="h-full rounded-full bg-gol-400" style={{ width: `${progress.data.total ? Math.round((progress.data.finished / progress.data.total) * 100) : 0}%` }} />
                  </div>
                </>
              ) : (
                <p className="mt-1 text-sm text-white/40">{progress.isError ? 'No disponible' : '…'}</p>
              )}
            </div>
          </div>

          <ul aria-label="Reglas del torneo" className="flex flex-wrap gap-1.5">
            <Rule icon={tournament.registration_open ? Unlock : Lock}>{tournament.registration_open ? 'Registros Abiertos' : 'Registros Cerrados'}</Rule>
            {!isKnockout && <Rule icon={CalendarDays}>{roundsLabel[tournament.rounds_per_season] ?? `${tournament.rounds_per_season} vueltas`}</Rule>}
            {tournament.tournament_format === 'group_knockout' && tournament.number_of_groups ? (
              <Rule icon={LayoutGrid}>
                {tournament.number_of_groups} grupos{tournament.teams_advancing_per_group ? ` · pasan ${tournament.teams_advancing_per_group}` : ''}
              </Rule>
            ) : null}
            {isKnockout && tournament.has_third_place_match && <Rule icon={Trophy}>Tercer lugar</Rule>}
            {tournament.max_players ? <Rule icon={Users}>Límite: {tournament.max_players} jugadores por equipo</Rule> : null}
            {tournament.age_validation_enabled && <Rule icon={ShieldCheck}>Edad {ages || 'validada'}</Rule>}
            {tournament.id_document_required && <Rule icon={UserCheck}>INE requerida</Rule>}
          </ul>
        </div>

        <div className="relative mt-auto flex flex-wrap items-center gap-2 border-t border-white/10 px-4 py-3 sm:px-5">
          <Button variant="outline" size="sm" className={action} onClick={() => setShowEdit(true)}>
            <Edit className="size-3.5" aria-hidden="true" />
            Editar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn(action, !tournament.is_active && 'border-gol-400/40 bg-gol-400/10 text-gol-200 hover:bg-gol-400/20')}
            disabled={update.isPending}
            onClick={() => {
              lastChange.current = 'status'
              update.mutate({ is_active: !tournament.is_active })
            }}
          >
            {update.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Power className="size-3.5" aria-hidden="true" />}
            {tournament.is_active ? 'Desactivar' : 'Activar'}
          </Button>
          <Button variant="outline" size="sm" className={action} disabled={update.isPending} onClick={() => setConfirmRegistration(true)}>
            {tournament.registration_open ? <Lock className="size-3.5" aria-hidden="true" /> : <Unlock className="size-3.5" aria-hidden="true" />}
            {tournament.registration_open ? 'Cerrar Registros' : 'Abrir Registros'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn(action, 'border-amber-400/25 text-amber-200 hover:bg-amber-400/10 hover:text-amber-100')}
            onClick={() => setShowReset(true)}
            aria-label={`Reiniciar torneo ${tournament.name}`}
            title="Empieza una nueva edición con las estadísticas en cero"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reiniciar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmDelete(true)}
            aria-label="Borrar Torneo"
            title="Borrar torneo"
            className="ml-auto size-8 rounded-lg border-red-500/20 bg-red-500/10 p-0 text-red-400 hover:bg-red-500/20 hover:text-red-300"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </article>

      <AlertDialog open={confirmRegistration} onOpenChange={setConfirmRegistration}>
        <AlertDialogContent className="max-w-[95vw] md:max-w-md bg-slate-900 border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white text-sm md:text-base">
              {tournament.registration_open ? 'Cerrar' : 'Abrir'} registros
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              ¿Estás seguro de que quieres {tournament.registration_open ? 'cerrar' : 'abrir'} los registros de jugadores para "{tournament.name}"?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel className="flex-1 h-9 bg-slate-800/50 border-white/10 text-gray-400 hover:text-white hover:bg-slate-700/50 text-xs md:text-sm">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="flex-1 h-9 bg-gol-400 hover:bg-gol-300 text-slate-950 text-xs md:text-sm"
              onClick={() => {
                lastChange.current = 'registration'
                update.mutate({ registration_open: !tournament.registration_open })
              }}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {showEdit && <TournamentForm leagueId={leagueId} tournament={tournament} onClose={() => setShowEdit(false)} />}
      {showReset && <TournamentForm reset leagueId={leagueId} tournament={tournament} onClose={() => setShowReset(false)} />}
      <ConfirmDeleteDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        name={tournament.name}
        consequences={['Todos los partidos del torneo', 'Todas las estadísticas de jugadores', 'Los equipos perderán su vinculación']}
        hint='Si solo quieres ocultar temporalmente el torneo, usa "Desactivar".'
        pending={remove.isPending}
        onConfirm={() => remove.mutate(tournament.id, { onSuccess: () => setConfirmDelete(false) })}
      />
    </>
  )
}
