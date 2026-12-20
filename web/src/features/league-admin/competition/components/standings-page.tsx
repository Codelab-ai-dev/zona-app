import { AlertTriangle, Edit, ImageDown, ListChecks, Loader2, Trophy } from 'lucide-react'
import { useState } from 'react'

import { ErrorState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useMyLeagues } from '@/features/leagues/api'
import { cn } from '@/lib/utils'

import { useStandings, useTournaments } from '../api'
import type { Standings } from '../types'
import { PointsAdjustmentDialog } from './points-adjustment-dialog'
import { StandingsEditDialog } from './standings-edit-dialog'
import { StandingsPosterGenerator } from './standings-poster-generator'
import { getTeamInitials } from './standings-poster'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const th = 'h-10 px-1 text-center text-[11px] font-medium uppercase tracking-wide text-white/50 md:px-2'
const td = 'px-1 text-center text-sm tabular-nums md:px-2'

export function StandingsPage({ leagueId }: { leagueId: string }) {
  const tournaments = useTournaments(leagueId)
  const leagues = useMyLeagues()
  const [chosen, setChosen] = useState('')
  const [selectedStanding, setSelectedStanding] = useState<Standings | null>(null)
  const [editingStats, setEditingStats] = useState<Standings | null>(null)
  const [posterOpen, setPosterOpen] = useState(false)

  const list = tournaments.data?.data ?? []
  // Default to the active tournament, then the first one.
  const selectedTournament = chosen || (list.find((t) => t.is_active) ?? list[0])?.id || ''
  const standings = useStandings(selectedTournament || undefined)
  const rows = standings.data?.data ?? []
  const league = leagues.data?.data.find((l) => l.id === leagueId)

  const goals = rows.reduce((sum, r) => sum + r.goals_for, 0)
  const adjusted = rows.filter((r) => r.points_adjustment !== 0).length

  if (tournaments.isPending) {
    return (
      <div role="status" className={`${panel} flex items-center justify-center py-12`}>
        <Loader2 className="mr-2 size-6 animate-spin text-gol-400" aria-hidden="true" />
        <span className="text-sm text-white/60">Cargando...</span>
      </div>
    )
  }
  if (tournaments.isError) return <ErrorState error={tournaments.error} onRetry={() => void tournaments.refetch()} />

  return (
    <section aria-labelledby="standings-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 id="standings-title" className="text-xl font-bold text-white sm:text-2xl">
            Tabla de Posiciones
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Gestiona la tabla de posiciones y aplica sanciones</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {list.length > 0 && (
            <>
              <Label htmlFor="tournament-select" className="sr-only">
                Seleccionar Torneo
              </Label>
              <Select value={selectedTournament} onValueChange={setChosen}>
                <SelectTrigger id="tournament-select" className="h-10 w-full border-white/15 bg-white/5 text-white sm:w-64">
                  <SelectValue placeholder="Seleccionar torneo" />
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
          <Button
            onClick={() => setPosterOpen(true)}
            disabled={standings.isPending || rows.length === 0}
            className="h-10 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300"
          >
            <ImageDown className="mr-2 size-4" aria-hidden="true" />
            Generar Imagen
          </Button>
        </div>
      </header>

      {rows.length > 0 && (
        <dl className="grid grid-cols-3 gap-3">
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Equipos</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-white">{rows.length}</dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Goles</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-white">{goals}</dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Con ajuste</dt>
            <dd className={cn('mt-1 font-display text-2xl font-bold', adjusted > 0 ? 'text-amber-200' : 'text-white')}>{adjusted}</dd>
          </div>
        </dl>
      )}

      {!selectedTournament ? (
        <div className={`${panel} py-12 text-center`}>
          <Trophy className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          <p className="text-sm font-medium text-white">Sin torneos</p>
          <p className="mt-1 text-sm text-white/60">Crea un torneo para ver la tabla</p>
        </div>
      ) : standings.isPending ? (
        <div role="status" className={`${panel} flex items-center justify-center py-12`}>
          <Loader2 className="mr-2 size-6 animate-spin text-gol-400" aria-hidden="true" />
          <span className="text-sm text-white/60">Cargando posiciones…</span>
        </div>
      ) : standings.isError ? (
        <ErrorState error={standings.error} onRetry={() => void standings.refetch()} />
      ) : rows.length === 0 ? (
        <div className={`${panel} py-12 text-center`}>
          <Trophy className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
          <p className="text-sm text-white/60">No hay equipos en este torneo</p>
        </div>
      ) : (
        <div className={`${panel} overflow-hidden`}>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-white/10 hover:bg-transparent">
                  <TableHead className={cn(th, 'w-10 md:w-12')}>
                    <abbr title="Posición" className="no-underline">#</abbr>
                  </TableHead>
                  <TableHead className={cn(th, 'text-left')}>Equipo</TableHead>
                  <TableHead className={th}><abbr title="Partidos jugados" className="no-underline">PJ</abbr></TableHead>
                  <TableHead className={cn(th, 'hidden sm:table-cell')}><abbr title="Ganados" className="no-underline">PG</abbr></TableHead>
                  <TableHead className={cn(th, 'hidden sm:table-cell')}><abbr title="Empatados" className="no-underline">PE</abbr></TableHead>
                  <TableHead className={cn(th, 'hidden sm:table-cell')}><abbr title="Perdidos" className="no-underline">PP</abbr></TableHead>
                  <TableHead className={cn(th, 'hidden md:table-cell')}><abbr title="Goles a favor" className="no-underline">GF</abbr></TableHead>
                  <TableHead className={cn(th, 'hidden md:table-cell')}><abbr title="Goles en contra" className="no-underline">GC</abbr></TableHead>
                  <TableHead className={th}><abbr title="Diferencia de goles" className="no-underline">DG</abbr></TableHead>
                  <TableHead className={cn(th, 'bg-gol-400/10 text-gol-300')}><abbr title="Puntos" className="no-underline">PTS</abbr></TableHead>
                  <TableHead className={cn(th, 'w-20')}>
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((team) => {
                  const hasAdjustment = team.points_adjustment !== 0
                  const podium = team.position <= 3
                  return (
                    <TableRow key={team.team_id} className="border-b border-white/5 hover:bg-white/[0.03]">
                      <TableCell className="px-1 text-center md:px-2">
                        <span
                          className={cn(
                            'inline-flex size-7 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                            team.position === 1 ? 'bg-gol-400 text-slate-950' : podium ? 'border border-gol-400/40 text-gol-300' : 'text-white/70',
                          )}
                        >
                          {team.position}
                        </span>
                      </TableCell>
                      <TableCell className="px-1 md:px-2">
                        <div className="flex items-center gap-2 md:gap-3">
                          <Avatar className="size-8 shrink-0 border border-white/15">
                            {team.team_logo && <AvatarImage src={team.team_logo} alt="" className={crestImageClass} />}
                            <AvatarFallback className="bg-slate-800 text-[10px] font-semibold text-white/80">
                              {getTeamInitials(team.team_name).slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <span className="block max-w-[140px] truncate text-sm font-medium text-white sm:max-w-none">{team.team_name}</span>
                            {hasAdjustment && (
                              <span
                                className="mt-0.5 inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-1.5 text-[10px] font-medium text-amber-200"
                                title={team.adjustment_reason || undefined}
                              >
                                <AlertTriangle className="size-2.5" aria-hidden="true" />
                                {team.points_adjustment > 0 ? '+' : ''}
                                {team.points_adjustment} pts
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className={cn(td, 'text-white/80')}>{team.matches_played}</TableCell>
                      <TableCell className={cn(td, 'hidden text-white/80 sm:table-cell')}>{team.matches_won}</TableCell>
                      <TableCell className={cn(td, 'hidden text-white/80 sm:table-cell')}>{team.matches_drawn}</TableCell>
                      <TableCell className={cn(td, 'hidden text-white/80 sm:table-cell')}>{team.matches_lost}</TableCell>
                      <TableCell className={cn(td, 'hidden text-white/60 md:table-cell')}>{team.goals_for}</TableCell>
                      <TableCell className={cn(td, 'hidden text-white/60 md:table-cell')}>{team.goals_against}</TableCell>
                      <TableCell className={td}>
                        <span className={team.goal_difference > 0 ? 'text-gol-300' : team.goal_difference < 0 ? 'text-red-300' : 'text-white/50'}>
                          {team.goal_difference > 0 ? '+' : ''}
                          {team.goal_difference}
                        </span>
                      </TableCell>
                      <TableCell className="bg-gol-400/[0.06] px-1 text-center md:px-2">
                        <div className="flex flex-col items-center">
                          <span className="font-display text-base font-bold text-white md:text-lg">{team.points + team.points_adjustment}</span>
                          {hasAdjustment && (
                            <span className="text-[10px] text-white/50">
                              ({team.points}
                              {team.points_adjustment >= 0 ? '+' : ''}
                              {team.points_adjustment})
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-1 text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingStats(team)}
                          aria-label={`Editar estadísticas de ${team.team_name}`}
                          title="Editar estadísticas"
                          className="size-8 p-0 text-white/60 hover:bg-white/10 hover:text-white"
                        >
                          <ListChecks className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedStanding(team)}
                          aria-label={`Ajustar puntos de ${team.team_name}`}
                          title="Ajustar puntos"
                          className="size-8 p-0 text-white/60 hover:bg-white/10 hover:text-white"
                        >
                          <Edit className="size-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <p className="border-t border-white/10 px-4 py-2.5 text-xs text-white/50">
            PJ jugados · PG ganados · PE empatados · PP perdidos · GF/GC goles a favor y en contra · DG diferencia
          </p>
        </div>
      )}

      {selectedStanding && (
        <PointsAdjustmentDialog standing={selectedStanding} tournamentId={selectedTournament} onClose={() => setSelectedStanding(null)} />
      )}

      {editingStats && (
        <StandingsEditDialog standing={editingStats} tournamentId={selectedTournament} onClose={() => setEditingStats(null)} />
      )}

      <StandingsPosterGenerator
        open={posterOpen}
        onOpenChange={setPosterOpen}
        standings={rows}
        leagueName={league?.name ?? ''}
        leagueLogo={league?.logo}
        tournamentName={list.find((t) => t.id === selectedTournament)?.name ?? 'Torneo'}
      />
    </section>
  )
}
