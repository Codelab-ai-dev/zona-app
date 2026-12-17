import { Loader2, Pencil, Plus, ShieldAlert, Target, Trophy } from 'lucide-react'
import { useState } from 'react'

import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

import { useDiscipline, useManualStats, useTopScorers, useTournaments, type ManualStats } from '../api'
import type { PlayerStats } from '../types'
import { DisciplineTable } from './discipline-table'
import { ManualStatsDialog } from './manual-stats-dialog'
import { ManualStatsList } from './manual-stats-list'
import { ScorerEditDialog } from './scorer-edit-dialog'
import { ScorersPodium } from './scorers-podium'

type ViewMode = 'scorers' | 'discipline'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const th = 'h-10 px-2 text-[11px] font-medium uppercase tracking-wide text-white/50'

function Loading({ label }: { label: string }) {
  return (
    <div role="status" className={`${panel} flex items-center justify-center py-12`}>
      <Loader2 className="mr-2 size-6 animate-spin text-gol-400" aria-hidden="true" />
      <span className="text-sm text-white/60">{label}</span>
    </div>
  )
}

export function TopScorersPage({ leagueId }: { leagueId: string }) {
  const tournaments = useTournaments(leagueId)
  const [chosen, setChosen] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('scorers')
  const [dialog, setDialog] = useState<{ editing?: ManualStats } | null>(null)
  const [editingScorer, setEditingScorer] = useState<PlayerStats | null>(null)

  const list = tournaments.data?.data ?? []
  const selectedTournament = chosen || (list.find((t) => t.is_active) ?? list[0])?.id || ''
  const scorers = useTopScorers(viewMode === 'scorers' ? selectedTournament || undefined : undefined)
  const manual = useManualStats(selectedTournament || undefined)
  const discipline = useDiscipline(viewMode === 'discipline' ? selectedTournament || undefined : undefined)

  if (tournaments.isPending) return <Loading label="Cargando goleadores..." />
  if (tournaments.isError) return <ErrorState error={tournaments.error} onRetry={() => void tournaments.refetch()} />

  const title = viewMode === 'scorers' ? 'Tabla de Goleadores' : 'Disciplina'
  const query = viewMode === 'scorers' ? scorers : discipline
  const rows = query.data?.data ?? []
  const topGoals = Math.max(1, ...rows.map((r) => r.goals))

  return (
    <section aria-labelledby="top-scorers-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 id="top-scorers-title" className="text-xl font-bold text-white sm:text-2xl">
            {title}
          </h1>
          <p className="mt-0.5 text-sm text-white/60">
            {viewMode === 'scorers' ? 'Ranking de goleadores de la liga' : 'Tarjetas amarillas y rojas de los jugadores'}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div role="group" aria-label="Vista" className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1">
            {([
              ['scorers', 'Goleadores', Target],
              ['discipline', 'Disciplina', ShieldAlert],
            ] as const).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={cn(
                  'inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                  viewMode === mode ? 'bg-gol-400 font-semibold text-slate-950' : 'text-white/70 hover:text-white',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          {list.length > 0 && (
            <>
              <Label htmlFor="tournament-select" className="sr-only">
                Seleccionar Torneo
              </Label>
              <Select value={selectedTournament} onValueChange={setChosen}>
                <SelectTrigger id="tournament-select" className="h-10 w-full border-white/15 bg-white/5 text-white sm:w-60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {list.map((tournament) => (
                    <SelectItem key={tournament.id} value={tournament.id}>
                      <Trophy className={cn('size-4', tournament.is_active ? 'text-gol-400' : 'text-white/40')} aria-hidden="true" />
                      {tournament.name} {tournament.is_active && '(Activo)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}
          {viewMode === 'scorers' && selectedTournament && (
            <Button onClick={() => setDialog({})} className="h-10 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <Plus className="mr-2 size-4" aria-hidden="true" />
              Agregar Goles
            </Button>
          )}
        </div>
      </header>

      {!selectedTournament ? (
        <div className={`${panel} py-12 text-center`}>
          <Target className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          <p className="text-sm font-medium text-white">Sin torneos</p>
          <p className="mt-1 text-sm text-white/60">Crea un torneo para ver estadísticas</p>
        </div>
      ) : query.isPending ? (
        <Loading label={viewMode === 'scorers' ? 'Cargando goleadores...' : 'Cargando datos disciplinarios...'} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <div className={`${panel} py-12 text-center`}>
          {viewMode === 'discipline' ? (
            <ShieldAlert className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          ) : (
            <Target className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          )}
          {viewMode === 'discipline' ? (
            <>
              <h3 className="mb-1 text-sm font-medium text-white">No hay registros disciplinarios</h3>
              <p className="text-sm text-white/60">No se han registrado tarjetas en partidos de este torneo.</p>
            </>
          ) : (
            <p className="text-sm text-white/60">No hay goles registrados en este torneo todavía</p>
          )}
        </div>
      ) : viewMode === 'discipline' ? (
        <DisciplineTable leagueId={leagueId} rows={rows} />
      ) : (
        <>
          {rows.length >= 3 && <ScorersPodium scorers={rows} />}
          <div className={`${panel} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <Trophy className="size-4 text-gol-400" aria-hidden="true" />
                Top Goleadores
              </h2>
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-white/70">{rows.length} jugadores con goles</span>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-white/10 hover:bg-transparent">
                    <TableHead className={cn(th, 'w-12 text-center')}>
                      <abbr title="Posición" className="no-underline">#</abbr>
                    </TableHead>
                    <TableHead className={th}>Jugador</TableHead>
                    <TableHead className={cn(th, 'hidden md:table-cell')}>Equipo</TableHead>
                    <TableHead className={cn(th, 'hidden text-center sm:table-cell')}>
                      <abbr title="Partidos" className="no-underline">PJ</abbr>
                    </TableHead>
                    <TableHead className={cn(th, 'w-40 text-gol-300')}>Goles</TableHead>
                    <TableHead className={cn(th, 'hidden text-center sm:table-cell')}>
                      <abbr title="Asistencias" className="no-underline">Asist.</abbr>
                    </TableHead>
                    <TableHead className={cn(th, 'hidden text-center md:table-cell')}>
                      <abbr title="Goles por partido" className="no-underline">Prom.</abbr>
                    </TableHead>
                    <TableHead className={cn(th, 'w-12')}>
                      <span className="sr-only">Acciones</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((scorer, index) => {
                    const position = index + 1
                    return (
                      <TableRow key={scorer.player_id} className="border-b border-white/5 hover:bg-white/[0.03]">
                        <TableCell className="px-2 text-center">
                          <span
                            className={cn(
                              'inline-flex size-7 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                              position === 1 ? 'bg-gol-400 text-slate-950' : position <= 3 ? 'border border-gol-400/40 text-gol-300' : 'text-white/70',
                            )}
                          >
                            {position}
                          </span>
                        </TableCell>
                        <TableCell className="px-2">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 px-1.5 font-display text-xs font-bold text-white/80">
                              #{scorer.jersey_number}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-white">{scorer.player_name}</span>
                              <span className="block truncate text-xs text-white/50 md:hidden" aria-hidden="true">
                                {scorer.team_name}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden px-2 text-sm text-white/70 md:table-cell">{scorer.team_name}</TableCell>
                        <TableCell className="hidden px-2 text-center text-sm tabular-nums text-white/70 sm:table-cell">{scorer.matches_played}</TableCell>
                        <TableCell className="px-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 text-right font-display text-lg font-bold tabular-nums text-white">{scorer.goals}</span>
                            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                              <span className="block h-full rounded-full bg-gol-400" style={{ width: `${(scorer.goals / topGoals) * 100}%` }} />
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden px-2 text-center text-sm tabular-nums text-white/70 sm:table-cell">{scorer.assists}</TableCell>
                        <TableCell className="hidden px-2 text-center text-sm tabular-nums text-white/60 md:table-cell">
                          {scorer.matches_played > 0 ? (scorer.goals / scorer.matches_played).toFixed(2) : '0.00'}
                        </TableCell>
                        <TableCell className="px-2 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingScorer(scorer)}
                            aria-label={`Editar estadísticas de ${scorer.player_name}`}
                            title="Editar"
                            className="size-8 p-0 text-white/60 hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </>
      )}

      {viewMode === 'scorers' && selectedTournament && (manual.data?.data.length ?? 0) > 0 && (
        <ManualStatsList tournamentId={selectedTournament} entries={manual.data?.data ?? []} onEdit={(entry) => setDialog({ editing: entry })} />
      )}
      {editingScorer && selectedTournament && (
        <ScorerEditDialog
          scorer={editingScorer}
          manual={manual.data?.data.find((m) => m.player_id === editingScorer.player_id)}
          tournamentId={selectedTournament}
          onClose={() => setEditingScorer(null)}
        />
      )}
      {dialog && selectedTournament && (
        <ManualStatsDialog
          leagueId={leagueId}
          tournamentId={selectedTournament}
          entries={manual.data?.data ?? []}
          editing={dialog.editing}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
