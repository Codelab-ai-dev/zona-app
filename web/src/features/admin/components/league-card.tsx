import { Edit, Power, Settings2, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { League } from '../types'
import { StatusPill, formatDay, initials, panel } from './admin-ui'

interface LeagueCardProps {
  league: League
  busy: boolean
  onEdit: () => void
  onFeatures: () => void
  onDeactivate: () => void
  onActivate: () => void
  onDelete: () => void
}

const action = 'h-8 gap-1.5 rounded-lg border-white/15 bg-white/5 px-2 text-xs sm:px-2.5 text-white/80 hover:bg-white/10 hover:text-white'

export function LeagueCard({ league, busy, onEdit, onFeatures, onDeactivate, onActivate, onDelete }: LeagueCardProps) {
  return (
    <article aria-label={league.name} className={cn(panel, 'relative flex flex-col overflow-hidden', !league.is_active && 'opacity-80')}>
      <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-x-0 top-0 h-20 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative flex items-start gap-3 p-4 pb-3">
        {league.logo ? (
          <img src={league.logo} alt={`Logo de ${league.name}`} className="size-12 shrink-0 rounded-xl border border-white/10 bg-slate-900 object-contain" />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-gol-400/20 bg-slate-900 font-display text-base font-extrabold text-gol-300" aria-hidden="true">
            {initials(league.name)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-white">{league.name}</h3>
          <p className="truncate text-xs text-white/50">/{league.slug}</p>
        </div>
        <StatusPill active={league.is_active} feminine />
      </div>

      <div className="relative flex-1 space-y-3 px-4 pb-4">
        {league.description ? <p className="line-clamp-2 text-sm text-white/70">{league.description}</p> : <p className="text-sm italic text-white/40">Sin descripción</p>}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <div className="flex gap-1">
            <dt className="text-white/50">Plan</dt>
            <dd className={league.product_mode === 'full' ? 'font-medium text-gol-300' : 'font-medium text-white/80'}>{league.product_mode === 'full' ? 'Completo' : 'Web'}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-white/50">Creada</dt>
            <dd className="text-white/80">{formatDay(league.created_at)}</dd>
          </div>
        </dl>
      </div>

      <div className="relative flex flex-wrap items-center gap-1.5 border-t border-white/10 px-4 py-3 sm:gap-2">
        <Button variant="outline" size="sm" onClick={onEdit} aria-label={`Editar ${league.name}`} className={action}>
          <Edit className="size-3.5" aria-hidden="true" />
          Editar
        </Button>
        <Button variant="outline" size="sm" onClick={onFeatures} title="Configurar features" aria-label={`Configurar features de ${league.name}`} className={action}>
          <Settings2 className="size-3.5" aria-hidden="true" />
          Features
        </Button>
        {league.is_active ? (
          <Button variant="outline" size="sm" onClick={onDeactivate} disabled={busy} aria-label="Desactivar liga" className={cn(action, 'text-white/70')}>
            <Power className="size-3.5" aria-hidden="true" />
            Desactivar
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={onActivate} disabled={busy} className={cn(action, 'border-gol-400/40 bg-gol-400/10 text-gol-200 hover:bg-gol-400/20')}>
            <Power className="size-3.5" aria-hidden="true" />
            Activar
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          aria-label={`Eliminar ${league.name}`}
          title="Eliminar liga"
          className="ml-auto size-8 rounded-lg border-red-500/20 bg-red-500/10 p-0 text-red-400 hover:bg-red-500/20 hover:text-red-300"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </article>
  )
}
