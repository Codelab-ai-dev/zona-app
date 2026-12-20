import { Edit, Loader2, Power, Trash2 } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { useDeleteTeam } from '../api'
import type { Team } from '../types'

interface TeamCardProps {
  team: Team
  tournamentName?: string
  /** Name of the team's owner, when known. */
  ownerName?: string
  disabled?: boolean
  onEdit: (team: Team) => void
  onToggle: (team: Team) => void
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

const day = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** The home kit as a diagonal band; Zona Gol stripes when the team has no colors yet. */
function kitStyle(team: Team): CSSProperties | undefined {
  const primary = team.home_primary_color
  if (!primary) return undefined
  const secondary = team.home_secondary_color ?? primary
  return { background: `linear-gradient(120deg, ${primary} 0 58%, ${secondary} 58% 100%)` }
}

const action = 'h-8 gap-1.5 rounded-lg border-white/15 bg-white/5 px-2.5 text-xs text-white/80 hover:bg-white/10 hover:text-white'

export function TeamCard({ team, tournamentName, ownerName, disabled, onEdit, onToggle }: TeamCardProps) {
  const remove = useDeleteTeam()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const kit = kitStyle(team)

  const openTeam = () => {
    setNavigating(true)
    void navigate(`/equipos/${team.id}`)
  }

  const facts = [
    { label: 'Torneo', value: team.tournament_id ? (tournamentName ?? 'Torneo asignado') : 'Sin torneo' },
    team.group_name ? { label: 'Grupo', value: team.group_name } : null,
    ownerName ? { label: 'Propietario', value: ownerName } : null,
    { label: 'Registrado', value: day(team.created_at) },
  ].filter((f): f is { label: string; value: string } => f !== null)

  return (
    <article
      aria-label={team.name}
      className={cn('relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl transition-colors hover:border-white/20', !team.is_active && 'opacity-80')}
    >
      {navigating && (
        <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="size-8 animate-spin text-gol-400 motion-reduce:animate-none" aria-hidden="true" />
            <p className="text-sm font-medium text-white">Cargando equipo...</p>
          </div>
        </div>
      )}

      {/* Mouse shortcut to the team page; the name link is the keyboard and screen reader way in. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        className="cursor-pointer"
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('a')) openTeam()
        }}
      >
        <div aria-hidden="true" className={cn('relative h-16', !kit && 'gol-stripes bg-slate-900')} style={kit}>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-950/60" />
        </div>
        <div className="relative px-4 pb-3">
          <div className="-mt-8 flex items-end justify-between gap-3">
            <Avatar className="size-16 border-4 border-slate-950 bg-slate-900">
              {team.logo && <AvatarImage src={team.logo} alt={`${team.name} logo`} className={crestImageClass} />}
              <AvatarFallback className="bg-slate-800 font-display text-lg font-extrabold text-gol-300">{initials(team.name)}</AvatarFallback>
            </Avatar>
            <span
              className={cn(
                'mb-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                team.is_active ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-amber-400/30 bg-amber-400/10 text-amber-200',
              )}
            >
              <span className={cn('size-1.5 rounded-full', team.is_active ? 'bg-gol-400' : 'bg-amber-300')} aria-hidden="true" />
              {team.is_active ? 'Aprobado' : 'Pendiente'}
            </span>
          </div>
          <h3 className="mt-2 truncate text-lg font-bold text-white">
            <Link to={`/equipos/${team.id}`} onClick={() => setNavigating(true)} className="hover:text-gol-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 rounded">
              {team.name}
            </Link>
          </h3>
          <p className="truncate text-xs text-white/50">/{team.slug}</p>
        </div>
      </div>

      <div className="flex-1 space-y-3 px-4 pb-4">
        {team.description && <p className="line-clamp-2 text-sm text-white/70">{team.description}</p>}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-xs text-white/50">{f.label}</dt>
              <dd className={cn('truncate', f.value === 'Sin torneo' ? 'text-white/50' : 'text-white/90')}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 px-4 py-3">
        <Button variant="outline" size="sm" onClick={() => onEdit(team)} className={action}>
          <Edit className="size-3.5" aria-hidden="true" />
          Editar
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onToggle(team)}
          className={cn(action, !team.is_active && 'border-gol-400/40 bg-gol-400/10 text-gol-200 hover:bg-gol-400/20')}
        >
          <Power className="size-3.5" aria-hidden="true" />
          {team.is_active ? 'Desactivar' : 'Activar'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmDelete(true)}
          aria-label="Eliminar Equipo"
          title="Eliminar equipo"
          className="ml-auto size-8 rounded-lg border-red-500/20 bg-red-500/10 p-0 text-red-400 hover:bg-red-500/20 hover:text-red-300"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      <ConfirmDeleteDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        name={team.name}
        consequences={['Todos los jugadores del equipo', 'Todas las estadísticas', 'El historial de partidos (la tabla se recalcula)']}
        hint="Considera desactivar el equipo si solo quieres ocultarlo."
        pending={remove.isPending}
        onConfirm={() => remove.mutate(team.id, { onSuccess: () => setConfirmDelete(false) })}
      />
    </article>
  )
}
