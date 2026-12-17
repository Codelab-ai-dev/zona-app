import { Ban, BadgeCheck, IdCard, Pencil, Trash2 } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { Player } from '../types'
import { initials } from '../utils'

function age(birthDate: string): number {
  const born = new Date(birthDate)
  const now = new Date()
  let years = now.getFullYear() - born.getUTCFullYear()
  if (now.getMonth() < born.getUTCMonth() || (now.getMonth() === born.getUTCMonth() && now.getDate() < born.getUTCDate())) years--
  return years
}

interface PlayerCardProps {
  player: Player
  suspended: boolean
  /** Omitted when the league has no QR credentials. */
  onCredential?: () => void
  onEdit: () => void
  onDeactivate: () => void
}

const actionButton = 'h-9 text-white/80 hover:bg-white/10 hover:text-white'

/** One player of the Jugadores section, shaped like a credential: number, photo, status and actions. */
export function PlayerCard({ player, suspended, onCredential, onEdit, onDeactivate }: PlayerCardProps) {
  return (
    <article
      aria-label={player.name}
      className={cn(
        'relative flex h-full flex-col overflow-hidden rounded-2xl border transition-colors',
        suspended ? 'border-red-400/50 bg-red-500/10' : 'border-white/15 bg-white/5 hover:border-white/25',
        !player.is_active && 'opacity-60',
      )}
    >
      {/* The jersey number as a large watermark, like the back of a shirt. */}
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-2 font-display text-6xl font-extrabold leading-none tracking-[-0.06em] text-white/[0.07]">
        {player.jersey_number}
      </span>

      <div className="relative flex items-start gap-3 p-4">
        <Avatar className="size-14 shrink-0 border border-white/15">
          {player.photo && <AvatarImage src={player.photo} alt={player.name} className="object-cover" />}
          <AvatarFallback className="bg-slate-800 text-base font-bold text-white/80">{initials(player.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="truncate text-base font-semibold text-white">{player.name}</span>
          </p>
          <p className="mt-0.5 text-sm text-white/70">
            <span className="mr-1.5 font-bold tabular-nums text-gol-300">#{player.jersey_number}</span>
            {player.position}
          </p>
          {player.birth_date && <p className="text-xs text-white/50">{age(player.birth_date)} años</p>}
        </div>
      </div>

      {(suspended || player.id_verified || !player.is_active) && (
        <div className="relative flex flex-wrap gap-1.5 px-4 pb-3">
          {suspended && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-medium text-red-200">
              <Ban className="size-3" aria-hidden="true" />
              Suspendido
            </span>
          )}
          {player.id_verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white/80">
              <BadgeCheck className="size-3 text-gol-300" aria-hidden="true" />
              Verificado
            </span>
          )}
          {!player.is_active && <span className="rounded-full border border-white/20 px-2 py-0.5 text-xs font-medium text-white/70">Inactivo</span>}
        </div>
      )}

      <div className="relative mt-auto flex items-center gap-1 border-t border-white/10 px-2 py-1.5">
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Editar a ${player.name}`} className={actionButton}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Button>
        {onCredential && (
          <Button variant="ghost" size="sm" onClick={onCredential} aria-label={`Credencial de ${player.name}`} className={actionButton}>
            <IdCard className="size-4" aria-hidden="true" />
            Credencial
          </Button>
        )}
        {player.is_active && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onDeactivate}
            aria-label={`Desactivar a ${player.name}`}
            title="Desactivar"
            className="ml-auto size-9 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </article>
  )
}
