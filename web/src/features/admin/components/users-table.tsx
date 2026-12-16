import { Edit, ShieldCheck, Shirt, Trophy, UserCheck, UserX, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { User } from '../types'
import { StatusPill, initials, panel } from './admin-ui'

export const roleInfo: Record<User['role'], { label: string; plural: string; icon: LucideIcon }> = {
  super_admin: { label: 'Super admin', plural: 'Super admins', icon: ShieldCheck },
  league_admin: { label: 'Admin de liga', plural: 'Admins de liga', icon: Trophy },
  team_owner: { label: 'Dueño de equipo', plural: 'Dueños de equipo', icon: Shirt },
}

interface UsersTableProps {
  users: User[]
  /** League names by id, to say which league a user belongs to. */
  leagueName?: (id: string) => string | undefined
  onEditClick: (user: User) => void
  /** Deactivates an active user or reactivates an inactive one. */
  onStatusClick: (user: User) => void
}

/* Wide screens: a table with room per column. Narrower: one card-like row per user. */
const cols = 'lg:grid lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1.1fr)_minmax(0,1.4fr)_6.5rem_5rem] lg:items-center lg:gap-x-6'
const iconButton = 'size-9 rounded-lg p-0 text-white/70 hover:bg-white/10 hover:text-white'

export function UsersTable({ users, leagueName, onEditClick, onStatusClick }: UsersTableProps) {
  return (
    <div className={cn(panel, 'overflow-hidden')}>
      <div aria-hidden="true" className={cn('hidden border-b border-white/10 px-6 py-3 text-xs font-medium text-white/50', cols)}>
        <span>Usuario</span>
        <span>Rol</span>
        <span>Liga</span>
        <span>Estado</span>
        <span className="text-right">Acciones</span>
      </div>
      <ul aria-label="Usuarios" className="divide-y divide-white/10">
        {users.map((user) => {
          const role = roleInfo[user.role]
          const RoleIcon = role.icon
          const league = user.league_id ? (leagueName?.(user.league_id) ?? 'Liga sin nombre') : undefined
          return (
            <li
              key={user.id}
              className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-4 transition-colors hover:bg-white/[0.03] sm:px-5 lg:px-6', cols, !user.is_active && 'opacity-70')}
            >
              {/* Narrow: who and actions on the first line, role, league and status below. Wide: one column each. */}
              <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 lg:col-auto lg:row-auto">
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                    user.is_active ? 'border-gol-400/25 bg-gol-400/10 text-gol-300' : 'border-white/15 bg-white/5 text-white/60',
                  )}
                  aria-hidden="true"
                >
                  {initials(user.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                  <p className="truncate text-xs text-white/55">{user.email}</p>
                  {user.phone && (
                    <p className="truncate text-xs tabular-nums text-white/45">
                      <span className="sr-only">Teléfono: </span>
                      <span>{user.phone}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="col-span-2 row-start-2 mt-3 flex items-center justify-between gap-3 pl-[3.25rem] lg:contents">
                <div className="flex min-w-0 flex-col gap-1 text-xs text-white/70 sm:flex-row sm:items-center sm:gap-2 lg:contents">
                  <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap lg:text-sm lg:text-white/80">
                    <RoleIcon className="size-3.5 text-gol-300" aria-hidden="true" />
                    <span>{role.label}</span>
                  </span>
                  {league ? (
                    <span className="min-w-0 truncate text-white/55 sm:text-white/70 lg:text-sm lg:text-white/80">
                      <span className="hidden text-white/30 sm:inline lg:hidden" aria-hidden="true">· </span>
                      <span className="sr-only">Liga: </span>
                      <span>{league}</span>
                    </span>
                  ) : (
                    <span className="hidden text-white/30 lg:inline" aria-hidden="true">—</span>
                  )}
                </div>
                <span className="shrink-0">
                  <StatusPill active={user.is_active} />
                </span>
              </div>

              <div className="col-start-2 row-start-1 flex justify-end gap-1 lg:col-auto lg:row-auto">
                <UserActions user={user} onEditClick={onEditClick} onStatusClick={onStatusClick} />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function UserActions({ user, onEditClick, onStatusClick }: { user: User } & Pick<UsersTableProps, 'onEditClick' | 'onStatusClick'>) {
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => onEditClick(user)} aria-label="Editar usuario" title="Editar" className={iconButton}>
        <Edit className="size-4" aria-hidden="true" />
      </Button>
      {user.is_active ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onStatusClick(user)}
          aria-label="Desactivar usuario"
          title="Desactivar"
          className={cn(iconButton, 'text-red-400 hover:bg-red-500/10 hover:text-red-300')}
        >
          <UserX className="size-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onStatusClick(user)}
          aria-label="Reactivar usuario"
          title="Reactivar"
          className={cn(iconButton, 'text-gol-300 hover:bg-gol-400/10 hover:text-gol-200')}
        >
          <UserCheck className="size-4" aria-hidden="true" />
        </Button>
      )}
    </>
  )
}
