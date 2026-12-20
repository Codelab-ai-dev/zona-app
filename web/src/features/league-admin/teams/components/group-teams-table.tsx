import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import { cn } from '@/lib/utils'

import type { Team } from '../types'

interface GroupTeamsTableProps {
  teams: Team[]
  /** Group letters of the tournament. */
  letters: string[]
  failed: Record<string, string>
  disabled: boolean
  onAssign: (teamId: string, group: string) => void
  /** Stacked card (unassigned) or compact row (inside a group card). */
  compact?: boolean
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

/** Teams with a per-row group selector; failed PATCHes are highlighted per team. */
export function GroupTeamsTable({ teams, letters, failed, disabled, onAssign, compact }: GroupTeamsTableProps) {
  const select = (team: Team, className: string) => (
    <Select value={team.group_name ?? ''} onValueChange={(value) => onAssign(team.id, value)} disabled={disabled}>
      <SelectTrigger
        className={cn('h-9 border-white/15 bg-white/[0.04] text-sm text-white data-[placeholder]:text-white/45', className)}
        aria-label={`Grupo de ${team.name}`}
      >
        <SelectValue placeholder="Asignar…" />
      </SelectTrigger>
      <SelectContent className="border-white/10 bg-slate-900">
        {letters.map((letter) => (
          <SelectItem key={letter} value={letter} className="text-white">
            Grupo {letter}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
  const avatar = (team: Team, size: string) => (
    <Avatar className={cn(size, 'shrink-0 border border-white/15')}>
      {team.logo && <AvatarImage src={team.logo} alt="" className={crestImageClass} />}
      <AvatarFallback className="bg-slate-800 text-[10px] font-semibold text-white/80">{initials(team.name)}</AvatarFallback>
    </Avatar>
  )

  if (!compact) {
    return (
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => (
          <li
            key={team.id}
            className={cn(
              'flex min-w-0 items-center gap-3 rounded-xl border p-2.5',
              failed[team.id] ? 'border-red-500/40 bg-red-500/10' : 'border-white/10 bg-slate-900/40',
            )}
          >
            {avatar(team, 'size-9')}
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{team.name}</span>
            {select(team, 'w-32 shrink-0')}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="space-y-1.5">
      {teams.map((team) => (
        <li
          key={team.id}
          className={cn(
            'flex min-w-0 items-center gap-3 rounded-xl border px-2.5 py-2 transition-colors',
            failed[team.id] ? 'border-red-500/40 bg-red-500/10' : 'border-transparent hover:bg-white/[0.04]',
          )}
        >
          {avatar(team, 'size-8')}
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{team.name}</span>
          {select(team, 'w-28 shrink-0')}
        </li>
      ))}
    </ul>
  )
}
