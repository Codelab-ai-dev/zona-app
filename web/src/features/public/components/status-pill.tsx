import { cn } from '@/lib/utils'

import type { TournamentStatus } from '../format'

const PILL: Record<TournamentStatus, string> = {
  'En Curso': 'border-gol-400/40 bg-gol-400/10 text-gol-300',
  Próximamente: 'border-slate-600 bg-slate-900 text-slate-300',
  Finalizado: 'border-transparent bg-slate-800 text-slate-400',
}

/** Tournament status; the label always carries the meaning, the dot is decorative. */
export function StatusPill({ status, className }: { status: TournamentStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium', PILL[status], className)}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', status === 'En Curso' ? 'animate-pulse bg-gol-400 motion-reduce:animate-none' : status === 'Próximamente' ? 'bg-slate-400' : 'bg-slate-600')} />
      {status}
    </span>
  )
}
