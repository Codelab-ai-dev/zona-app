import { useEffect, useState } from 'react'
import { Lock, ShieldCheck } from 'lucide-react'

import { EmptyState, QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useLeagueTournaments } from '@/features/leagues/api'

import { useTeamsByLeague } from './api'
import { checkAge } from './age'
import { BirthDateDialog } from './components/birth-date-dialog'
import { DocumentDialog } from './components/document-dialog'
import { LeaguePicker } from './components/league-picker'
import { VerificationFilters } from './components/verification-filters'
import { VerificationRow } from './components/verification-row'
import { VerificationSummary } from './components/verification-summary'
import type { LeaguePlayerVerification, VerificationStatus } from './types'
import { useSelectedLeague } from './use-selected-league'
import { useDecideVerification, useLeagueVerification, useVerificationSummary } from './verification-api'
import { toast } from 'sonner'

const PAGE_SIZE = 20

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

export function VerificationPage() {
  const { leaguesQuery, leagueId, setLeagueId } = useSelectedLeague()
  const [status, setStatus] = useState<VerificationStatus | ''>('pending')
  const [teamId, setTeamId] = useState('')
  const [search, setSearch] = useState('')
  const [ageOnly, setAgeOnly] = useState(true)
  const [offset, setOffset] = useState(0)
  const [viewing, setViewing] = useState<LeaguePlayerVerification | null>(null)
  const [editing, setEditing] = useState<LeaguePlayerVerification | null>(null)
  const q = useDebounced(search.trim())

  const listQuery = useLeagueVerification(leagueId, { status, teamId, q, ageOnly, limit: PAGE_SIZE, offset })
  const summaryQuery = useVerificationSummary(leagueId, ageOnly)
  const teams = useTeamsByLeague(leagueId).data?.data ?? []
  const tournaments = useLeagueTournaments(leagueId).data?.data ?? []
  const decide = useDecideVerification(leagueId)

  const rulesOf = (teamIdOfRow: string) => {
    const tournamentId = teams.find((t) => t.id === teamIdOfRow)?.tournament_id
    return tournaments.find((t) => t.id === tournamentId)
  }
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setOffset(0)
  }

  const approve = async (row: LeaguePlayerVerification) => {
    setViewing(null)
    try {
      await decide.mutateAsync({ playerId: row.player_id, body: { verified: true, document_key: row.document_key } })
      toast.success(`${row.name} verificado`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo actualizar la verificación')
    }
  }

  const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
  const pageButton = 'h-9 border border-white/15 text-white/80 hover:bg-white/10 hover:text-white'

  return (
    <div className="space-y-6 pb-8">
      <header>
        <h1 className="text-xl font-bold text-white sm:text-2xl">Verificación de Jugadores</h1>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/60">
          <Lock className="size-3.5 shrink-0" aria-hidden="true" />
          Revisa y verifica los documentos de identidad. Los documentos son privados.
        </p>
      </header>

      <QueryState
        query={leaguesQuery}
        isEmpty={(data) => data.data.length === 0}
        loadingLabel="Cargando ligas…"
        empty={<EmptyState title="No hay ligas" description="No administras ninguna liga" />}
      >
        {(leaguesRes) => (
          <div className="space-y-6">
            <LeaguePicker leagues={leaguesRes.data} value={leagueId} onChange={reset(setLeagueId)} />
            <VerificationSummary summary={summaryQuery.data} active={status} onPick={reset(setStatus)} />

            <section aria-labelledby="verification-list-title" className={`${panel} overflow-hidden`}>
              <div className="space-y-4 border-b border-white/10 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 id="verification-list-title" className="flex items-center gap-2 text-base font-semibold text-white">
                    <ShieldCheck className="size-4 text-gol-400" aria-hidden="true" />
                    Lista de Jugadores
                  </h2>
                  <div className="flex items-center gap-2">
                    <Switch id="age-only" checked={ageOnly} onCheckedChange={reset(setAgeOnly)} />
                    <Label htmlFor="age-only" className="text-sm text-white/80">Solo torneos con validación de edad</Label>
                  </div>
                </div>
                <VerificationFilters
                  status={status}
                  teamId={teamId}
                  search={search}
                  teams={teams}
                  onStatus={reset(setStatus)}
                  onTeam={reset(setTeamId)}
                  onSearch={reset(setSearch)}
                />
              </div>
              <QueryState
                query={listQuery}
                isEmpty={(data) => data.data.length === 0}
                loadingLabel="Cargando jugadores…"
                empty={
                  <div className="p-4">
                    <EmptyState
                      title="No hay jugadores"
                      description={
                        ageOnly
                          ? 'No hay jugadores en esta categoría. Solo se muestran jugadores de torneos con validación de edad: desactiva «Solo torneos con validación de edad» para ver a todos.'
                          : 'No hay jugadores en esta categoría'
                      }
                    />
                  </div>
                }
              >
                {(res) => {
                  const total = res.page.total ?? res.data.length
                  return (
                    <>
                      <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_auto] gap-4 border-b border-white/10 px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-white/50 md:grid" aria-hidden="true">
                        <span>Jugador</span>
                        <span>Equipo</span>
                        <span>Edad y estado</span>
                        <span className="text-right">Acciones</span>
                      </div>
                      <ul className="divide-y divide-white/5">
                        {res.data.map((row) => (
                          <VerificationRow
                            key={row.player_id}
                            row={row}
                            leagueId={leagueId}
                            age={checkAge(row.birth_date, rulesOf(row.team_id))}
                            teamLogo={teams.find((t) => t.id === row.team_id)?.logo}
                            onView={setViewing}
                            onEditBirthDate={setEditing}
                          />
                        ))}
                      </ul>
                      <nav aria-label="Paginación" className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 text-sm text-white/60">
                        <span className="tabular-nums">{offset + 1}–{offset + res.data.length} de {total}</span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" className={pageButton} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                            Anterior
                          </Button>
                          <Button size="sm" variant="ghost" className={pageButton} disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>
                            Siguiente
                          </Button>
                        </div>
                      </nav>
                    </>
                  )
                }}
              </QueryState>
            </section>
          </div>
        )}
      </QueryState>

      {viewing && <DocumentDialog row={viewing} onClose={() => setViewing(null)} onApprove={(r) => void approve(r)} />}
      {editing && <BirthDateDialog key={editing.player_id} row={editing} leagueId={leagueId} onClose={() => setEditing(null)} />}
    </div>
  )
}
