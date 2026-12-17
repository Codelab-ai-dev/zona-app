import { Apple, ClipboardList, Dumbbell, HeartPulse, Pencil, QrCode, RotateCcw, Stethoscope, Trash2, UserRound, Users, type LucideIcon } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { CoachingStaff } from '../types'
import { initials } from '../utils'

function age(birthDate: string): number {
  const born = new Date(birthDate)
  const now = new Date()
  let years = now.getFullYear() - born.getUTCFullYear()
  if (now.getMonth() < born.getUTCMonth() || (now.getMonth() === born.getUTCMonth() && now.getDate() < born.getUTCDate())) years--
  return years
}

const roleIcons: Record<string, LucideIcon> = {
  'Entrenador Principal': ClipboardList,
  'Asistente Técnico': Users,
  'Preparador Físico': Dumbbell,
  Médico: Stethoscope,
  Kinesiologo: HeartPulse,
  Nutricionista: Apple,
}

interface CoachingStaffRowProps {
  staff: CoachingStaff
  onEdit: () => void
  onDeactivate: () => void
  onReactivate: () => void
  /** Omitted when the league has no QR credentials. */
  onCredential?: () => void
  reactivating?: boolean
  /** The head coach gets a larger card at the top of the section. */
  featured?: boolean
}

const actionButton = 'h-9 text-white/80 hover:bg-white/10 hover:text-white'

/** One member of the Cuerpo Técnico section: photo, role, identity details and actions. */
export function CoachingStaffRow({ staff, onEdit, onDeactivate, onReactivate, onCredential, reactivating, featured }: CoachingStaffRowProps) {
  const RoleIcon = roleIcons[staff.role] ?? UserRound
  const details = [staff.birth_date && `${age(staff.birth_date)} años`, staff.cedula && `Cédula ${staff.cedula}`].filter(Boolean)

  return (
    <article
      aria-label={staff.name}
      className={cn(
        'relative flex h-full flex-col overflow-hidden rounded-2xl border transition-colors',
        featured ? 'border-gol-400/30 bg-gol-400/[0.06]' : 'border-white/15 bg-white/5 hover:border-white/25',
        !staff.is_active && 'opacity-60',
      )}
    >
      {featured && <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-0 opacity-30 [mask-image:linear-gradient(110deg,black,transparent_55%)]" />}

      <div className={cn('relative flex items-center gap-4', featured ? 'p-5' : 'p-4')}>
        <Avatar className={cn('shrink-0 border border-white/15', featured ? 'size-20' : 'size-14')}>
          {staff.photo && <AvatarImage src={staff.photo} alt={staff.name} className="object-cover" />}
          <AvatarFallback className={cn('bg-slate-800 font-bold text-white/80', featured ? 'text-xl' : 'text-base')}>{initials(staff.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className={cn('inline-flex items-center gap-1.5 text-xs font-medium', featured ? 'text-gol-300' : 'text-white/70')}>
            <RoleIcon className="size-3.5" aria-hidden="true" />
            {staff.role}
          </p>
          <p className={cn('truncate font-semibold text-white', featured ? 'mt-0.5 font-display text-xl sm:text-2xl' : 'text-base')}>{staff.name}</p>
          {details.length > 0 && <p className="mt-0.5 text-xs text-white/50">{details.join(' · ')}</p>}
          {!staff.is_active && (
            <span className="mt-1.5 inline-block rounded-full border border-white/20 px-2 py-0.5 text-xs font-medium text-white/70">Inactivo</span>
          )}
        </div>
      </div>

      <div className="relative mt-auto flex items-center gap-1 border-t border-white/10 px-2 py-1.5">
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Editar a ${staff.name}`} className={actionButton}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Button>
        {onCredential && (
          <Button variant="ghost" size="sm" onClick={onCredential} aria-label={`Credencial de ${staff.name}`} className={actionButton}>
            <QrCode className="size-4" aria-hidden="true" />
            Credencial
          </Button>
        )}
        {staff.is_active ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={onDeactivate}
            aria-label={`Desactivar a ${staff.name}`}
            title="Desactivar"
            className="ml-auto size-9 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReactivate}
            disabled={reactivating}
            aria-label={`Activar a ${staff.name}`}
            className="ml-auto h-9 text-gol-300 hover:bg-gol-400/10 hover:text-gol-200"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            {reactivating ? 'Activando…' : 'Activar'}
          </Button>
        )}
      </div>
    </article>
  )
}
