import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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
import { Lock, Plus, Search, User } from 'lucide-react'
import { toast } from 'sonner'

import { countUsedExceptions } from '../age-rules'
import { useLeagueQrEnabled, useTeam, useTeamPlayers, useTeamSuspensions, useCreatePlayer, useDeactivatePlayer, useUpdatePlayer, useUploadFile } from '../api'
import { useTeamRules } from '../use-team-rules'
import type { CreatePlayerRequest, Player } from '../types'
import { PLAYER_POSITIONS, POSITION_GROUPS } from '../constants'
import { PlayerCredential } from '../components/player-credential'
import { PlayerForm } from '../components/player-form'
import { PlayerCard } from '../components/player-card'
import { ExceptionalRequest } from '../components/exceptional-request'
import { PlayerEditDialog } from '../components/player-edit-dialog'
import { LimitBanner, RegistrationClosedBanner } from '../components/registration-banners'
import { pageSubtitle, pageTitle } from '../glass'

const ALL = 'all'
const INACTIVE = 'inactive'

/** The group a position belongs to; positions outside the known groups go to "Otros". */
function groupOf(position: string): string {
  return POSITION_GROUPS.find((g) => g.positions.includes(position))?.plural ?? 'Otros'
}

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function PlayerManagementPage({ teamId }: { teamId: string }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [deletePlayerId, setDeletePlayerId] = useState<string | null>(null)
  const [credentialPlayer, setCredentialPlayer] = useState<Player | null>(null)
  const [editPlayer, setEditPlayer] = useState<Player | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>(ALL)

  const team = useTeam(teamId)
  const players = useTeamPlayers(teamId)
  const suspensions = useTeamSuspensions(teamId)
  const rules = useTeamRules(teamId)
  const qrEnabled = useLeagueQrEnabled(team.data?.league_id).data === true
  const createPlayer = useCreatePlayer()
  const updatePlayer = useUpdatePlayer()
  const uploadFile = useUploadFile()
  const deactivatePlayer = useDeactivatePlayer()

  // Errors propagate to the form, which maps 422 fields onto its inputs.
  const handleCreatePlayer = async (data: CreatePlayerRequest, photo?: File) => {
    const created = await createPlayer.mutateAsync({ teamId, data })
    setIsDialogOpen(false)
    if (!photo) return
    // The photo is scoped to the player id, so it can only be uploaded after creation.
    try {
      const uploaded = await uploadFile.mutateAsync({ file: photo, scope: 'player', scopeId: created.id })
      if (uploaded.url) await updatePlayer.mutateAsync({ playerId: created.id, data: { photo: uploaded.url } })
    } catch {
      toast.warning('El jugador se agregó, pero no se pudo guardar su foto')
    }
  }

  const suspended = new Set(
    (suspensions.data?.data ?? []).filter((x) => x.status === 'active').map((x) => x.player_id),
  )

  const playerList = players.data?.data ?? []
  const activeCount = playerList.filter((p) => p.is_active).length
  const atLimit = rules.maxPlayers !== null && activeCount >= rules.maxPlayers
  const canRegister = rules.registrationOpen && !atLimit
  const buttonLabel = !rules.registrationOpen ? 'Registros Cerrados' : atLimit ? 'Límite Alcanzado' : 'Nuevo Jugador'

  return (
    <div className="space-y-6">
      {!rules.registrationOpen && <RegistrationClosedBanner />}
      {rules.maxPlayers !== null && rules.registrationOpen && (
        <LimitBanner
          title="Límite de jugadores"
          atLimitText={`Has registrado el máximo de ${rules.maxPlayers} jugadores permitidos para este torneo.`}
          used={activeCount}
          max={rules.maxPlayers}
          noun="jugadores"
        />
      )}

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h2 className={pageTitle}>Jugadores</h2>
          <p className={pageSubtitle}>
            {activeCount} {activeCount === 1 ? 'jugador activo' : 'jugadores activos'}
            {playerList.length > activeCount && ` · ${playerList.length - activeCount} ${playerList.length - activeCount === 1 ? 'inactivo' : 'inactivos'}`}
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button disabled={!canRegister} className="h-10 w-full bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300 sm:w-auto">
              {rules.registrationOpen ? <Plus className="w-4 h-4 mr-2" aria-hidden="true" /> : <Lock className="w-4 h-4 mr-2" aria-hidden="true" />}
              {buttonLabel}
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-slate-900 border-slate-700 max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-white">Registrar Nuevo Jugador</DialogTitle>
              <DialogDescription className="text-slate-400">Completa la información del jugador</DialogDescription>
            </DialogHeader>
            <PlayerForm
              positions={PLAYER_POSITIONS}
              ageRules={rules.ageRules}
              usedExceptions={countUsedExceptions(playerList, rules.ageRules)}
              onSubmit={handleCreatePlayer}
              isLoading={createPlayer.isPending || uploadFile.isPending || updatePlayer.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      <QueryState
        query={players}
        isEmpty={(res) => res.data.length === 0}
        empty={
          <div className="text-center py-12">
            <User className="w-12 h-12 text-gray-400 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-base sm:text-lg font-medium text-white mb-2">Sin jugadores</h3>
            <p className="text-white/70">Comienza registrando jugadores para tu equipo</p>
          </div>
        }
      >
        {(res) => {
          const inactive = res.data.filter((p) => !p.is_active)
          const groups = [...POSITION_GROUPS.map((g) => g.plural), 'Otros']
            .map((name) => ({ name, players: res.data.filter((p) => p.is_active && groupOf(p.position) === name) }))
            .filter((g) => g.players.length > 0)
          const chips = [
            { id: ALL, label: 'Todos', count: res.data.length },
            ...groups.map((g) => ({ id: g.name, label: g.name, count: g.players.length })),
            ...(inactive.length > 0 ? [{ id: INACTIVE, label: 'Inactivos', count: inactive.length }] : []),
          ]
          const current = chips.some((c) => c.id === filter) ? filter : ALL
          const q = normalize(query.trim())
          const matches = (p: Player) => !q || normalize(p.name).includes(q) || String(p.jersey_number) === q.replace('#', '')
          const sections = [...groups, { name: 'Inactivos', players: inactive }]
            .filter((g) => current === ALL || g.name === current || (current === INACTIVE && g.name === 'Inactivos'))
            .map((g) => ({ ...g, players: g.players.filter(matches).sort((a, b) => a.jersey_number - b.jersey_number) }))
            .filter((g) => g.players.length > 0)

          return (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative md:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" aria-hidden="true" />
                  <Input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por nombre o número"
                    aria-label="Buscar jugador"
                    className="h-10 border-white/15 bg-white/5 pl-9 text-white placeholder:text-white/40"
                  />
                </div>
                <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                  <div role="group" aria-label="Filtrar por posición" className="flex w-max gap-1.5">
                    {chips.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={current === c.id}
                        aria-label={`${c.label} (${c.count})`}
                        onClick={() => setFilter(c.id)}
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                          current === c.id ? 'border-gol-400/50 bg-gol-400/15 font-medium text-white' : 'border-white/15 text-white/70 hover:border-white/30 hover:text-white',
                        )}
                      >
                        {c.label}
                        <span className="text-xs tabular-nums text-white/50">{c.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {sections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/60">
                  Ningún jugador coincide con la búsqueda
                </p>
              ) : (
                sections.map((section) => (
                  <section key={section.name} aria-label={section.name}>
                    <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
                      {section.name}
                      <span className="tabular-nums text-white/40">{section.players.length}</span>
                    </h3>
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {section.players.map((player) => (
                        <li key={player.id}>
                          <PlayerCard
                            player={player}
                            suspended={suspended.has(player.id)}
                            onCredential={qrEnabled ? () => setCredentialPlayer(player) : undefined}
                            onEdit={() => setEditPlayer(player)}
                            onDeactivate={() => setDeletePlayerId(player.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          )
        }}
      </QueryState>

      <AlertDialog open={Boolean(deletePlayerId)} onOpenChange={(open) => !open && setDeletePlayerId(null)}>
        <AlertDialogContent className="bg-slate-900 border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Desactivar Jugador</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">¿Estás seguro de que quieres desactivar este jugador? Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletePlayerId && deactivatePlayer.mutate(deletePlayerId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Desactivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {!rules.registrationOpen && rules.team?.tournament_id && (
        <ExceptionalRequest teamId={teamId} tournamentId={rules.team.tournament_id} />
      )}

      {editPlayer && (
        <PlayerEditDialog
          player={editPlayer}
          ageRules={rules.ageRules}
          usedExceptions={countUsedExceptions(playerList, rules.ageRules, editPlayer.id)}
          onClose={() => setEditPlayer(null)}
        />
      )}

      {credentialPlayer && team.data && (
        <PlayerCredential
          open
          onOpenChange={(open) => !open && setCredentialPlayer(null)}
          player={credentialPlayer}
          teamName={team.data.name}
          teamLogo={team.data.logo}
          leagueId={team.data.league_id}
        />
      )}
    </div>
  )
}
