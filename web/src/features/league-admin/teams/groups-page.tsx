import { useState } from 'react'
import { AlertCircle, Info, Loader2, RefreshCw, Shuffle, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { EmptyState, QueryState } from '@/components/states'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useLeagueTournaments } from '@/features/leagues/api'
import type { Tournament } from '@/features/leagues/types'
import { cn } from '@/lib/utils'

import { useTeamsByLeague, useUpdateTeam } from './api'
import { GroupTeamsTable } from './components/group-teams-table'
import { LeaguePicker } from './components/league-picker'
import { groupTeams, lettersFor, planAutoDistribute, unassignedTeams, type Assignment } from './groups-logic'
import type { Team } from './types'
import { useSelectedLeague } from './use-selected-league'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Error desconocido')

/** The original managed the league's active tournament, only when it is "Grupos + Eliminación". */
const pickTournament = (tournaments: Tournament[]) => {
  const active = tournaments.filter((t) => t.is_active)
  return active.find((t) => t.tournament_format === 'group_knockout') ?? active[0]
}

function NotAvailable() {
  return (
    <section aria-labelledby="groups-title" className="space-y-6">
      <header>
        <h1 id="groups-title" className="text-xl font-bold text-white sm:text-2xl">Gestión de Grupos</h1>
        <p className="mt-0.5 text-sm text-white/60">Reparte los equipos del torneo en sus grupos.</p>
      </header>
      <div className={cn(panel, 'flex flex-col items-center px-6 py-14 text-center')}>
        <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-white/5" aria-hidden="true">
          <Trophy className="size-7 text-white/40" />
        </span>
        <h2 className="text-lg font-semibold text-white">No disponible</h2>
        <p className="mt-1 max-w-md text-sm text-white/60">
          La gestión de grupos solo está disponible para torneos de formato &quot;Grupos + Eliminación&quot;
        </p>
        <Link to="/liga-admin/torneos" className="mt-5 inline-flex h-9 items-center rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white hover:bg-white/10">
          Ir a Torneos
        </Link>
      </div>
    </section>
  )
}

function TournamentGroups({ leagueId, tournament }: { leagueId: string; tournament: Tournament }) {
  const teamsQuery = useTeamsByLeague(leagueId)
  const updateTeam = useUpdateTeam()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<Record<string, string>>({})
  const [confirmShuffle, setConfirmShuffle] = useState(false)

  const groupCount = tournament.number_of_groups || 4
  const letters = lettersFor(groupCount)
  const allTeams = teamsQuery.data?.data ?? []
  const teams: Team[] = allTeams
    .filter((t) => t.tournament_id === tournament.id && t.is_active)
    .sort((a, b) => a.name.localeCompare(b.name))
  const nameOf = (id: string) => allTeams.find((t) => t.id === id)?.name ?? id
  const unassigned = unassignedTeams(teams, groupCount)

  /** One PATCH /teams/{id} per assignment; failures are collected per team. */
  const applyAssignments = async (assignments: Assignment[]) => {
    setBusy(true)
    setFailed({})
    const errors: Record<string, string> = {}
    let ok = 0
    for (const { teamId, group } of assignments) {
      try {
        await updateTeam.mutateAsync({ teamId, team: { group_name: group } })
        ok++
      } catch (error) {
        errors[teamId] = errorMessage(error)
      }
    }
    setFailed(errors)
    setBusy(false)
    return { ok, failures: Object.keys(errors).length }
  }

  const handleAssign = async (teamId: string, group: string) => {
    const { ok, failures } = await applyAssignments([{ teamId, group }])
    if (ok > 0) toast.success(`${nameOf(teamId)} asignado al grupo ${group}`)
    if (failures > 0) toast.error(`No se pudo asignar ${nameOf(teamId)}`)
  }

  const runAutoDistribute = async () => {
    setConfirmShuffle(false)
    const { ok, failures } = await applyAssignments(planAutoDistribute(teams, groupCount))
    if (failures > 0) toast.warning(`${ok} equipos distribuidos, ${failures} fallaron`)
    else toast.success(`${ok} equipos distribuidos automáticamente`)
  }

  // Shuffling reassigns every team, so ask first when some already have a group.
  const handleAutoDistribute = () => {
    if (teams.some((t) => t.group_name)) setConfirmShuffle(true)
    else void runAutoDistribute()
  }

  const failedList = Object.entries(failed)
  const advancing = tournament.teams_advancing_per_group || 2
  const assigned = teams.length - unassigned.length
  const groups = groupTeams(teams, groupCount)
  const target = Math.ceil(teams.length / groupCount)
  return (
    <QueryState
      query={teamsQuery}
      loadingLabel="Cargando grupos..."
    >
      {() => (
        <section aria-labelledby="groups-title" className="space-y-6">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 id="groups-title" className="text-xl font-bold text-white sm:text-2xl">Gestión de Grupos</h1>
              <p className="mt-0.5 text-sm text-white/60">
                {tournament.name} - {groupCount} grupos
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                variant="outline"
                onClick={() => void teamsQuery.refetch()}
                disabled={busy || teamsQuery.isFetching}
                className="h-9 border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              >
                <RefreshCw className={cn('mr-1.5 size-4', teamsQuery.isFetching && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
                Actualizar
              </Button>
              <Button
                onClick={handleAutoDistribute}
                disabled={busy || teams.length === 0}
                className="h-9 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300"
              >
                <Shuffle className="mr-1.5 size-4" aria-hidden="true" />
                Distribuir Automáticamente
              </Button>
            </div>
          </header>

          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Equipos" value={teams.length} />
            <Tile label="Con grupo" value={assigned} meter={teams.length > 0 ? assigned / teams.length : 0} />
            <Tile label="Sin grupo" value={unassigned.length} warn={unassigned.length > 0} />
            <Tile label="Avanzan por grupo" value={advancing} />
          </dl>

          {busy && (
            <p role="status" className="flex items-center gap-2 text-sm text-white/70">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Procesando…
            </p>
          )}

          {failedList.length > 0 && (
            <div role="alert" className="flex gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">No se pudo actualizar:</p>
                <ul className="mt-1 list-disc pl-5 text-red-200/90">
                  {failedList.map(([id, message]) => (
                    <li key={id}>
                      {nameOf(id)}: {message}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {unassigned.length > 0 && (
            <section aria-labelledby="groups-unassigned" className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-400/15" aria-hidden="true">
                  <Users className="size-4 text-amber-300" />
                </span>
                <div>
                  <h2 id="groups-unassigned" className="font-semibold text-white">Equipos sin Grupo ({unassigned.length})</h2>
                  <p className="text-xs text-white/55">Asigna estos equipos a un grupo para continuar</p>
                </div>
              </div>
              <GroupTeamsTable teams={unassigned} letters={letters} failed={failed} disabled={busy} onAssign={handleAssign} />
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {groups.map(([letter, list]) => (
              <section key={letter} aria-labelledby={`group-${letter}`} className={cn(panel, 'flex flex-col')}>
                <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gol-400 font-display text-lg font-bold text-slate-950" aria-hidden="true">
                    {letter}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 id={`group-${letter}`} className="font-semibold text-white">Grupo {letter}</h2>
                    <p className="text-xs text-white/50">{list.length} equipos asignados</p>
                  </div>
                  {teams.length > 0 && list.length !== target && (
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-white/60" title={`Con ${teams.length} equipos, lo parejo son ${target} por grupo`}>
                      {list.length < target ? `Faltan ${target - list.length}` : `+${list.length - target}`}
                    </span>
                  )}
                </div>
                <div className="flex-1 p-3">
                  {list.length === 0 ? (
                    <div className="flex h-full min-h-24 items-center justify-center rounded-xl border border-dashed border-white/10 py-6">
                      <p className="text-sm text-white/50">No hay equipos asignados</p>
                    </div>
                  ) : (
                    <GroupTeamsTable compact teams={list} letters={letters} failed={failed} disabled={busy} onAssign={handleAssign} />
                  )}
                </div>
              </section>
            ))}
          </div>

          <div className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-300" aria-hidden="true" />
            <p className="text-sm text-white/70">
              <strong className="text-white">Nota:</strong> Una vez que asignes los equipos a sus grupos, podrás generar los partidos de la fase de grupos en la sección{' '}
              <Link to="/liga-admin/fixtures" className="text-gol-300 underline-offset-2 hover:underline">&quot;Fixtures&quot;</Link>. Los mejores{' '}
              {advancing} equipos de cada grupo avanzarán a la fase de eliminación directa.
            </p>
          </div>

          <AlertDialog open={confirmShuffle} onOpenChange={setConfirmShuffle}>
            <AlertDialogContent className="border-white/10 bg-slate-900 text-white">
              <AlertDialogHeader>
                <AlertDialogTitle>Distribuir automáticamente</AlertDialogTitle>
                <AlertDialogDescription className="text-white/60">
                  Se reasignarán al azar los {teams.length} equipos del torneo, incluidos los que ya tienen grupo. ¿Continuar?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white">Cancelar</AlertDialogCancel>
                <Button onClick={() => void runAutoDistribute()} className="bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
                  Distribuir
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}
    </QueryState>
  )
}

function Tile({ label, value, warn, meter }: { label: string; value: number; warn?: boolean; meter?: number }) {
  return (
    <div className={cn('rounded-2xl border bg-white/[0.04] p-4 backdrop-blur-xl', warn ? 'border-amber-400/35' : 'border-white/10')}>
      <dt className="text-xs font-medium uppercase tracking-wide text-white/50">{label}</dt>
      <dd className={cn('mt-1 font-display text-2xl font-bold tabular-nums', warn ? 'text-amber-200' : 'text-white')}>{value}</dd>
      {meter !== undefined && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <div className="h-full rounded-full bg-gol-400" style={{ width: `${Math.round(meter * 100)}%` }} />
        </div>
      )}
    </div>
  )
}

export function GroupsPage() {
  const { leaguesQuery, leagueId, setLeagueId } = useSelectedLeague()
  const tournamentsQuery = useLeagueTournaments(leagueId)

  return (
    <div className="space-y-6 pb-8">
      <QueryState
        query={leaguesQuery}
        isEmpty={(data) => data.data.length === 0}
        loadingLabel="Cargando ligas…"
        empty={<EmptyState title="No hay ligas" description="No administras ninguna liga" />}
      >
        {(leaguesRes) => (
          <div className="space-y-6">
            <LeaguePicker leagues={leaguesRes.data} value={leagueId} onChange={setLeagueId} />
            <QueryState query={tournamentsQuery} loadingLabel="Cargando grupos...">
              {(res) => {
                const tournament = pickTournament(res.data)
                return tournament && tournament.tournament_format === 'group_knockout' ? (
                  <TournamentGroups key={tournament.id} leagueId={leagueId} tournament={tournament} />
                ) : (
                  <NotAvailable />
                )
              }}
            </QueryState>
          </div>
        )}
      </QueryState>
    </div>
  )
}
