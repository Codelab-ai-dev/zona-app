import { CheckCircle, Pencil, XCircle } from 'lucide-react'
import { useState } from 'react'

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
import { useTeamPlayers } from '@/features/league-admin/matches/api'
import { cn } from '@/lib/utils'

import { useCancelSuspension, useCompleteSuspension } from '../api'
import type { Suspension } from '../types'

export const suspensionTypeLabels: Record<Suspension['suspension_type'], string> = {
  disciplinary_committee: 'Comité Disciplinario',
  yellow_accumulation: 'Acumulación de Amarillas',
  red_card: 'Tarjeta Roja',
  other: 'Otro',
}

const statusBadge: Record<Suspension['status'], { label: string; className: string; dot: string }> = {
  active: { label: 'Activa', className: 'border-red-400/40 bg-red-500/10 text-red-200', dot: 'bg-red-400' },
  completed: { label: 'Completada', className: 'border-gol-400/40 bg-gol-400/10 text-gol-300', dot: 'bg-gol-400' },
  cancelled: { label: 'Cancelada', className: 'border-white/15 bg-white/5 text-white/60', dot: 'bg-white/40' },
}

const dialogClass = 'bg-slate-900 border-white/10 text-white'
const dialogDescription = 'text-gray-400'
const keepButton = 'bg-slate-800/50 border-white/10 text-white hover:bg-slate-700 hover:text-white'

type Confirming = 'cancel' | 'complete' | null

/** Player name and jersey, resolved from the team roster (the API only returns ids). */
function PlayerName({ teamId, playerId }: { teamId: string; playerId: string }) {
  const players = useTeamPlayers(teamId)
  const player = players.data?.data.find((p) => p.id === playerId)
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="inline-flex h-9 min-w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-1.5 font-display text-sm font-bold text-white/80">
        {player ? `#${player.jersey_number}` : '#'}
      </span>
      <h3 className="truncate font-semibold text-white">
        {player?.name ?? (players.isPending ? 'Cargando…' : 'Jugador desconocido')}
      </h3>
    </div>
  )
}

interface Props {
  suspension: Suspension
  teamName?: string
  onEdit: () => void
}

export function SuspensionRow({ suspension, teamName, onEdit }: Props) {
  const [confirming, setConfirming] = useState<Confirming>(null)
  const cancel = useCancelSuspension(suspension.id)
  const complete = useCompleteSuspension(suspension.id)
  const isActive = suspension.status === 'active'
  const pending = cancel.isPending || complete.isPending
  const status = statusBadge[suspension.status]

  const run = async (action: 'cancel' | 'complete') => {
    try {
      await (action === 'cancel' ? cancel : complete).mutateAsync()
      setConfirming(null)
    } catch {
      // The mutation already shows the error toast; keep the dialog open.
    }
  }

  const remaining = Math.max(0, suspension.matches_to_serve - suspension.matches_served)
  const percent = suspension.matches_to_serve > 0 ? Math.min(100, (suspension.matches_served / suspension.matches_to_serve) * 100) : 0
  const since = new Date(suspension.start_date || suspension.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

  return (
    <>
      <article
        className={cn(
          'flex flex-col gap-3 rounded-2xl border bg-white/[0.04] p-4 backdrop-blur-xl',
          isActive ? 'border-red-400/25' : 'border-white/10',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <PlayerName teamId={suspension.team_id} playerId={suspension.player_id} />
            <p className="mt-1 truncate text-sm text-white/60">{teamName ?? '—'}</p>
          </div>
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', status.className)}>
            <span className={cn('size-1.5 rounded-full', status.dot)} aria-hidden="true" />
            {status.label}
          </span>
        </div>

        <div className="space-y-1">
          <span className="inline-flex rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-white/70">
            {suspensionTypeLabels[suspension.suspension_type]}
          </span>
          <p className="text-sm text-white/90">{suspension.reason}</p>
          {suspension.notes && <p className="text-xs text-white/50">{suspension.notes}</p>}
        </div>

        <div className="mt-auto space-y-1.5">
          <div className="flex items-baseline justify-between text-xs text-white/60">
            <span>
              <span className="font-display text-base font-bold text-white">
                {suspension.matches_served} / {suspension.matches_to_serve}
              </span>{' '}
              partidos cumplidos
            </span>
            {isActive && <span>{remaining === 1 ? 'Falta 1' : `Faltan ${remaining}`}</span>}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
            <div className={cn('h-full rounded-full', isActive ? 'bg-red-400' : 'bg-gol-400')} style={{ width: `${percent}%` }} />
          </div>
          <p className="text-[11px] text-white/40">Desde {since}</p>
        </div>

        {isActive && (
          <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
            <Button size="sm" variant="ghost" onClick={onEdit} className="h-8 border border-white/15 text-white/80 hover:bg-white/10 hover:text-white">
              <Pencil className="mr-1 size-3.5" aria-hidden="true" />
              Editar
            </Button>
            <Button size="sm" onClick={() => setConfirming('complete')} disabled={pending} className="h-8 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <CheckCircle className="mr-1 size-3.5" aria-hidden="true" />
              Completar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirming('cancel')}
              disabled={pending}
              className="ml-auto h-8 text-red-300 hover:bg-red-500/15 hover:text-red-200"
            >
              <XCircle className="mr-1 size-3.5" aria-hidden="true" />
              Cancelar
            </Button>
          </div>
        )}
      </article>

      <AlertDialog open={confirming === 'cancel'} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Cancelar Suspensión</AlertDialogTitle>
            <AlertDialogDescription className={dialogDescription}>
              ¿Estás seguro de que deseas cancelar esta suspensión? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={keepButton}>No, mantener</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void run('cancel')
              }}
              disabled={cancel.isPending}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              {cancel.isPending ? 'Cancelando…' : 'Sí, cancelar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirming === 'complete'} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Completar Suspensión</AlertDialogTitle>
            <AlertDialogDescription className={dialogDescription}>
              Se marcará la suspensión como cumplida y el jugador quedará habilitado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={keepButton}>No, volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void run('complete')
              }}
              disabled={complete.isPending}
              className="bg-gol-400 hover:bg-gol-300 text-slate-950"
            >
              {complete.isPending ? 'Completando…' : 'Sí, completar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
