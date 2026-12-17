import { useMemo, useRef, useState } from 'react'
import { Loader2, Plus, Power } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { QueryState } from '@/components/states'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ApiError } from '@/lib/api/client'
import { useActivateLeagues, useAdminLeagues, useDeleteLeague, useToggleLeagueStatus } from '../api'
import { CredentialsDialog } from './credentials-dialog'
import { LeagueCard } from './league-card'
import { LeagueFeaturesEditor } from './league-features-editor'
import { LeagueFormDialog, type CreatedLeagueInfo } from './league-form-dialog'
import type { League } from '../types'
import { FilterChips, NoMatches, PageHeader, SearchField, normalize } from './admin-ui'

const DELETE_CONSEQUENCES = [
  'Se eliminan todos los torneos de la liga',
  'Se eliminan los equipos y jugadores',
  'Se eliminan los partidos y estadísticas',
  'Se eliminan las finanzas (cuotas, multas y pagos)',
  'Se eliminan los vínculos de WhatsApp',
  'Los usuarios y los videos se conservan, pero quedan sin liga',
]

type StatusFilter = 'all' | 'active' | 'inactive'

export function LeagueManagement() {
  const leagues = useAdminLeagues()
  const toggleStatus = useToggleLeagueStatus()
  const activateAll = useActivateLeagues()
  const deleteLeague = useDeleteLeague()
  const [formOpen, setFormOpen] = useState(false)
  // Changes after an edit or a finished creation so a reopened dialog starts clean.
  const [formSeq, setFormSeq] = useState(0)
  const justCreated = useRef(false)
  const [editingLeague, setEditingLeague] = useState<League | null>(null)
  const [editingFeatures, setEditingFeatures] = useState<League | null>(null)
  const [deactivating, setDeactivating] = useState<League | null>(null)
  const [deleting, setDeleting] = useState<League | null>(null)
  const [credentials, setCredentials] = useState<{ email: string; password: string; leagueName: string } | null>(null)

  const handleEditClick = (league: League) => {
    setEditingLeague(league)
    setFormOpen(true)
  }

  const handleToggleStatus = async (league: League) => {
    try {
      await toggleStatus.mutateAsync({ id: league.id, is_active: !league.is_active })
      toast.success(`Liga ${!league.is_active ? 'activada' : 'desactivada'} exitosamente`)
    } catch {
      toast.error('Error al cambiar el estado de la liga')
    }
  }

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open)
    if (!open) {
      // A cancelled create keeps its state (and what a failed attempt already created).
      if (editingLeague || justCreated.current) setFormSeq((n) => n + 1)
      justCreated.current = false
      setEditingLeague(null)
    }
  }

  const handleCreated = ({ leagueName, credentials: creds }: CreatedLeagueInfo) => {
    justCreated.current = true
    if (creds) setCredentials({ ...creds, leagueName })
  }

  const handleActivateAll = async (inactive: League[]) => {
    const result = await activateAll.mutateAsync(inactive)
    if (result.failed.length === 0) {
      toast.success(`${result.activated} ${result.activated === 1 ? 'liga activada' : 'ligas activadas'} exitosamente`)
      return
    }
    const names = result.failed.map((f) => f.league.name).join(', ')
    toast.error(`Se activaron ${result.activated} de ${inactive.length} ligas. No se pudo activar: ${names}`)
  }

  const handleDelete = async () => {
    if (!deleting) return
    try {
      await deleteLeague.mutateAsync(deleting.id)
      toast.success(`Liga "${deleting.name}" eliminada`)
      setDeleting(null)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Error al eliminar la liga')
    }
  }

  const all = useMemo(() => leagues.data?.data ?? [], [leagues.data])
  const inactive = all.filter((l) => !l.is_active)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const visible = all
    .filter((l) => status === 'all' || (status === 'active') === l.is_active)
    .filter((l) => {
      const q = normalize(query.trim())
      return !q || normalize(l.name).includes(q) || normalize(l.slug).includes(q)
    })
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name, 'es'))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de Ligas"
        subtitle={leagues.data ? `${all.length} ${all.length === 1 ? 'liga' : 'ligas'} · ${all.length - inactive.length} ${all.length - inactive.length === 1 ? 'activa' : 'activas'}` : 'Administra todas las ligas del sistema'}
        actions={
          <>
            {inactive.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleActivateAll(inactive)}
                disabled={activateAll.isPending}
                className="h-9 border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              >
                {activateAll.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Power className="size-4" aria-hidden="true" />}
                {activateAll.isPending ? 'Activando…' : `Activar todas (${inactive.length})`}
              </Button>
            )}
            <Button onClick={() => setFormOpen(true)} size="sm" className="h-9 border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <Plus className="size-4" aria-hidden="true" />
              Nueva Liga
            </Button>
          </>
        }
      />

      <LeagueFormDialog
        key={`${editingLeague?.id ?? 'new'}-${formSeq}`}
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        league={editingLeague}
        onCreated={handleCreated}
      />
      <LeagueFeaturesEditor key={editingFeatures?.id ?? 'none'} open={!!editingFeatures} onOpenChange={(open) => !open && setEditingFeatures(null)} league={editingFeatures} />
      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />

      <QueryState query={leagues} loadingLabel="Cargando ligas…" isEmpty={(res) => res.data.length === 0}>
        {() => (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <SearchField value={query} onChange={setQuery} placeholder="Buscar por nombre o slug" label="Buscar liga" />
              <FilterChips
                label="Filtrar por estado"
                value={status}
                onChange={setStatus}
                chips={[
                  { id: 'all', label: 'Todas', count: all.length },
                  { id: 'active', label: 'Activas', count: all.length - inactive.length },
                  { id: 'inactive', label: 'Inactivas', count: inactive.length },
                ]}
              />
            </div>
            {visible.length === 0 ? (
              <NoMatches>Ninguna liga coincide con la búsqueda</NoMatches>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((league) => (
                  <LeagueCard
                    key={league.id}
                    league={league}
                    busy={toggleStatus.isPending}
                    onEdit={() => handleEditClick(league)}
                    onFeatures={() => setEditingFeatures(league)}
                    onDeactivate={() => setDeactivating(league)}
                    onActivate={() => void handleToggleStatus(league)}
                    onDelete={() => setDeleting(league)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </QueryState>

      <ConfirmDeleteDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={deleting?.name ?? ''}
        consequences={DELETE_CONSEQUENCES}
        hint="Si solo quieres ocultar la liga, usa Desactivar: se puede reactivar después."
        pending={deleteLeague.isPending}
        onConfirm={() => void handleDelete()}
      />

      <AlertDialog open={!!deactivating} onOpenChange={() => setDeactivating(null)}>
        <AlertDialogContent className="bg-slate-900 border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Desactivar liga</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que quieres desactivar "{deactivating?.name}"? Se ocultará de la interfaz pública pero se puede reactivar después.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-end gap-3">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (deactivating) {
                  await handleToggleStatus(deactivating)
                  setDeactivating(null)
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Desactivar
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
