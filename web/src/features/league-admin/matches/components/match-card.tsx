import { Ban, ClipboardList, Edit, History, MapPin, MoreHorizontal, QrCode, RotateCcw, Target, Trash2, Users } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

import type { MatchWithRelations } from '../types'
import { isOverdue } from './calendar-dates'

interface MatchCardProps {
  match: MatchWithRelations
  onEdit: () => void
  onResult: () => void
  onDelete: () => void
  onQr: () => void
  onAttendance: () => void
  onReport: () => void
  /** Asks to cancel the match, or to reactivate it when it is cancelled. */
  onStatus: () => void
  /** Asks to take a finished match back to scheduled. */
  onReopen: () => void
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

/** Decorative crest: the team name always sits next to it as text. */
export function Crest({ name, logo }: { name: string; logo?: string }) {
  return (
    <Avatar className="size-8 shrink-0 border border-white/15" aria-hidden="true">
      {logo && <AvatarImage src={logo} alt="" className={crestImageClass} />}
      <AvatarFallback className="bg-slate-800 text-[10px] font-semibold text-white/80">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

export type Tone = 'gol' | 'sky' | 'amber' | 'red' | 'slate'

const TONES: Record<Tone, string> = {
  gol: 'border-gol-400/40 bg-gol-400/10 text-gol-300',
  sky: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  amber: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  red: 'border-red-400/40 bg-red-400/10 text-red-200',
  slate: 'border-white/15 bg-white/5 text-white/70',
}
const DOTS: Record<Tone, string> = {
  gol: 'bg-gol-400',
  sky: 'bg-sky-400',
  amber: 'bg-amber-400',
  red: 'bg-red-400',
  slate: 'bg-white/50',
}

/** Status pill: a dot plus a word, never color alone. */
export function Pill({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', TONES[tone])}>
      <span className={cn('size-1.5 rounded-full', DOTS[tone])} aria-hidden="true" />
      {children}
    </span>
  )
}

/** One match row of a round: when, who, score, state and actions. */
export function MatchCard({ match, onEdit, onResult, onDelete, onQr, onAttendance, onReport, onStatus, onReopen }: MatchCardProps) {
  const dateObj = new Date(match.match_date)
  const weekday = dateObj.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '').replace(/^./, (c) => c.toUpperCase())
  const dateStr = dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
  const timeStr = match.match_time ? match.match_time.slice(0, 5) : dateObj.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })

  const isFinished = match.status === 'finished'
  const isScheduled = match.status === 'scheduled'
  const isCancelled = match.status === 'cancelled'
  const overdue = isOverdue(match)

  const status: [Tone, string] = isFinished
    ? ['slate', 'Finalizado']
    : match.status === 'in_progress'
      ? ['gol', 'En juego']
      : isCancelled
        ? ['red', 'Cancelado']
        : overdue
          ? ['amber', 'Falta resultado']
          : ['sky', 'Programado']

  const icon = 'size-8 p-0'
  return (
    <div
      className={cn(
        'grid gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03] md:grid-cols-[6.5rem_minmax(0,1fr)_auto] md:items-center md:gap-4',
        isCancelled && 'opacity-70',
      )}
    >
      {/* When and where */}
      <div className="flex items-center gap-2 text-xs text-white/60 md:flex-col md:items-start md:gap-0.5">
        <span className="font-medium text-white/90">
          {weekday} {dateStr}
        </span>
        <span className="font-display text-sm tabular-nums text-white">{timeStr}</span>
        {match.field_number && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" aria-hidden="true" />
            Campo {match.field_number}
          </span>
        )}
      </div>

      {/* Teams and score */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-col-reverse items-center gap-1.5 sm:flex-row sm:justify-end sm:gap-2">
          <p className={cn('line-clamp-2 break-words text-center text-sm font-medium sm:truncate sm:text-right', isFinished && match.home_score < match.away_score ? 'text-white/60' : 'text-white')}>
            {match.home_team_name}
          </p>
          <Crest name={match.home_team_name} logo={match.home_team_logo} />
        </div>
        <div className="flex min-w-16 flex-col items-center">
          {isFinished ? (
            <span className="rounded-lg border border-gol-400/30 bg-gol-400/10 px-2.5 py-1 font-display text-base font-bold tabular-nums text-gol-300">
              {match.home_score} - {match.away_score}
            </span>
          ) : (
            <span className={cn('rounded-lg border border-white/10 px-2.5 py-1 text-xs font-semibold uppercase text-white/50', isCancelled && 'line-through')}>
              vs
            </span>
          )}
          {isFinished && match.home_penalties != null && match.away_penalties != null && (
            <span className="mt-0.5 text-[10px] text-white/50">
              (pen. {match.home_penalties}-{match.away_penalties})
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5 sm:flex-row sm:gap-2">
          <Crest name={match.away_team_name} logo={match.away_team_logo} />
          <p className={cn('line-clamp-2 break-words text-center text-sm font-medium sm:truncate sm:text-left', isFinished && match.away_score < match.home_score ? 'text-white/60' : 'text-white')}>
            {match.away_team_name}
          </p>
        </div>
      </div>

      {/* State and actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:flex-nowrap md:justify-end">
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={status[0]}>{status[1]}</Pill>
          <Pill tone={match.is_published ? 'gol' : 'amber'}>{match.is_published ? 'Publicado' : 'Borrador'}</Pill>
        </div>

        <div className="ml-auto flex items-center gap-1">
          {(isScheduled || isFinished) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onResult}
              title={isFinished ? 'Editar Marcador' : 'Ingresar resultado'}
              className={cn(
                icon,
                isFinished
                  ? 'text-white/70 hover:bg-white/10 hover:text-white'
                  : 'bg-gol-400 text-slate-950 hover:bg-gol-300 hover:text-slate-950',
              )}
            >
              <Target className="size-4" aria-hidden="true" />
              <span className="sr-only">{isFinished ? 'Editar Marcador' : 'Ingresar resultado'}</span>
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onEdit} title="Editar programación" className={cn(icon, 'text-white/70 hover:bg-white/10 hover:text-white')}>
            <Edit className="size-4" aria-hidden="true" />
            <span className="sr-only">Editar</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" aria-label="Más acciones" title="Más acciones" className={cn(icon, 'text-white/70 hover:bg-white/10 hover:text-white')}>
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-white/10 bg-slate-900 text-white">
              <DropdownMenuItem onSelect={onQr}>
                <QrCode className="size-4" aria-hidden="true" />
                Código QR
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onAttendance}>
                <Users className="size-4" aria-hidden="true" />
                Asistencia
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onReport}>
                <ClipboardList className="size-4" aria-hidden="true" />
                Acta arbitral
              </DropdownMenuItem>
              {isFinished && (
                <DropdownMenuItem onSelect={onReopen}>
                  <History className="size-4" aria-hidden="true" />
                  Reabrir partido
                </DropdownMenuItem>
              )}
              {!isFinished && (
                <DropdownMenuItem onSelect={onStatus}>
                  {isCancelled ? <RotateCcw className="size-4" aria-hidden="true" /> : <Ban className="size-4" aria-hidden="true" />}
                  {isCancelled ? 'Reactivar partido' : 'Cancelar partido'}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="ghost" onClick={onDelete} title="Eliminar" className={cn(icon, 'text-red-300/80 hover:bg-red-500/15 hover:text-red-200')}>
            <Trash2 className="size-4" aria-hidden="true" />
            <span className="sr-only">Eliminar</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
