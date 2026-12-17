import { useState } from 'react'
import { Plus, Search, Shield } from 'lucide-react'

import { EmptyState, QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useLeagueTournaments } from '@/features/leagues/api'
import { cn } from '@/lib/utils'

import { useLeagueUserNames, useTeamsByLeague } from './api'
import { CreateTeamDialog } from './components/create-team-dialog'
import { LeaguePicker } from './components/league-picker'
import { TeamsTable } from './components/teams-table'
import { useSelectedLeague } from './use-selected-league'

import type { Team } from './types'

const filterTeams = (teams: Team[], filter: string) => {
  if (filter === 'all') return teams
  if (filter === 'none') return teams.filter((t) => !t.tournament_id)
  return teams.filter((t) => t.tournament_id === filter)
}

type Status = 'all' | 'active' | 'inactive'

/** Lower case without accents, for forgiving searches. */
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function EmptyTeams({ total }: { total: number }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-gol-400/10 text-gol-300">
        <Shield className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mb-1 text-base font-semibold text-white">{total === 0 ? 'No hay equipos registrados' : 'No hay equipos con estos filtros'}</h3>
      <p className="text-sm text-white/60">
        {total === 0 ? 'Los equipos aparecerán aquí cuando se registren en tu liga' : 'Cambia la búsqueda o el torneo, o agrega equipos a este torneo'}
      </p>
    </div>
  )
}

export function TeamsListPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [filter, setFilter] = useState('all')
  const [status, setStatus] = useState<Status>('all')
  const [query, setQuery] = useState('')
  const { leaguesQuery, leagueId, setLeagueId } = useSelectedLeague()
  const teamsQuery = useTeamsByLeague(leagueId)
  const ownerNames = useLeagueUserNames(leagueId).data
  const tournaments = useLeagueTournaments(leagueId).data?.data ?? []
  const tournamentNames = Object.fromEntries(tournaments.map((t) => [t.id, t.name]))

  return (
    <div className="space-y-6">
      <QueryState
        query={leaguesQuery}
        isEmpty={(data) => data.data.length === 0}
        loadingLabel="Cargando ligas…"
        empty={<EmptyState title="No hay ligas" description="No administras ninguna liga" />}
      >
        {(leaguesRes) => (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl font-bold text-white sm:text-2xl">Gestión de Equipos</h1>
                <p className="text-sm text-white/60">
                  {teamsQuery.data && teamsQuery.data.data.length > 0
                    ? `${teamsQuery.data.data.length} ${teamsQuery.data.data.length === 1 ? 'equipo' : 'equipos'} · ${teamsQuery.data.data.filter((t) => t.is_active).length} aprobados`
                    : 'Administra los equipos de tu liga'}
                </p>
              </div>
              <Button onClick={() => setIsCreateOpen(true)} className="h-9 w-fit border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
                <Plus className="size-4" aria-hidden="true" />
                Agregar Equipo
              </Button>
            </div>

            <LeaguePicker leagues={leaguesRes.data} value={leagueId} onChange={setLeagueId} />

            <QueryState
              query={teamsQuery}
              isEmpty={(data) => data.data.length === 0}
              loadingLabel="Cargando equipos…"
              empty={<EmptyTeams total={0} />}
            >
              {(res) => {
                const byTournament = filterTeams(res.data, filter)
                const q = normalize(query.trim())
                const shown = byTournament
                  .filter((t) => status === 'all' || (status === 'active') === t.is_active)
                  .filter((t) => !q || normalize(t.name).includes(q) || normalize(t.slug).includes(q))
                  .sort((a, b) => a.name.localeCompare(b.name, 'es'))
                const chips: { id: Status; label: string; count: number }[] = [
                  { id: 'all', label: 'Todos', count: byTournament.length },
                  { id: 'active', label: 'Aprobados', count: byTournament.filter((t) => t.is_active).length },
                  { id: 'inactive', label: 'Pendientes', count: byTournament.filter((t) => !t.is_active).length },
                ]
                return (
                  <>
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                      <div className="relative lg:w-72">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" aria-hidden="true" />
                        <Input
                          type="search"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Buscar equipo"
                          aria-label="Buscar equipo"
                          className="h-10 border-white/15 bg-white/5 pl-9 text-white placeholder:text-white/40"
                        />
                      </div>
                      <Select value={filter} onValueChange={setFilter}>
                        <SelectTrigger id="tournament-filter" aria-label="Filtrar por torneo" className="h-10 w-full border-white/15 bg-white/5 text-white lg:w-64">
                          <SelectValue placeholder="Todos los torneos" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-slate-900">
                          <SelectItem value="all" className="text-white">Todos los equipos</SelectItem>
                          <SelectItem value="none" className="text-white">Sin torneo asignado</SelectItem>
                          {tournaments.map((t) => (
                            <SelectItem key={t.id} value={t.id} className="text-white">{t.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5 lg:ml-auto">
                        {chips.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={status === c.id}
                            aria-label={`${c.label} (${c.count})`}
                            onClick={() => setStatus(c.id)}
                            className={cn(
                              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                              status === c.id ? 'border-gol-400/50 bg-gol-400/15 font-medium text-white' : 'border-white/15 text-white/70 hover:border-white/30 hover:text-white',
                            )}
                          >
                            {c.label}
                            <span className="text-xs tabular-nums text-white/50">{c.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="sr-only" role="status">
                      {shown.length} equipo{shown.length !== 1 ? 's' : ''}
                    </p>
                    {shown.length === 0 ? <EmptyTeams total={res.data.length} /> : <TeamsTable teams={shown} tournamentNames={tournamentNames} ownerNames={ownerNames} />}
                  </>
                )
              }}
            </QueryState>

            <CreateTeamDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} leagueId={leagueId} />
          </>
        )}
      </QueryState>
    </div>
  )
}
