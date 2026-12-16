import { useState } from 'react'
import { Plus } from 'lucide-react'

import { QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'

import { useAdminLeagues, useAdminUsers } from '../api'
import type { User } from '../types'
import { CreateUserDialog } from './create-user-dialog'
import { EditUserDialog } from './edit-user-dialog'
import { FilterChips, NoMatches, PageHeader, SearchField, normalize } from './admin-ui'
import { UserStatusDialog } from './user-status-dialog'
import { UsersTable, roleInfo } from './users-table'

type RoleFilter = 'all' | User['role'] | 'inactive'
const ROLES: User['role'][] = ['league_admin', 'team_owner', 'super_admin']

export function UsersManagement() {
  const users = useAdminUsers()
  // Same query as the other admin sections, only to name each user's league.
  const leagues = useAdminLeagues({ limit: 100 })
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [statusConfirm, setStatusConfirm] = useState<User | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<RoleFilter>('all')

  const handleEditClick = (user: User) => {
    setEditingUser(user)
    setEditOpen(true)
  }

  const leagueName = (id: string) => leagues.data?.data.find((l) => l.id === id)?.name
  const all = users.data?.data ?? []
  const active = all.filter((u) => u.is_active).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de Usuarios"
        subtitle={users.data ? `${all.length} ${all.length === 1 ? 'usuario' : 'usuarios'} · ${active} ${active === 1 ? 'activo' : 'activos'}` : 'Administra usuarios del sistema'}
        actions={
          <Button onClick={() => setCreateOpen(true)} size="sm" className="h-9 border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
            <Plus className="size-4" aria-hidden="true" />
            Nuevo Usuario
          </Button>
        }
      />

      <QueryState query={users} loadingLabel="Cargando usuarios…" isEmpty={(res) => res.data.length === 0}>
        {(res) => {
          const chips = [
            { id: 'all' as RoleFilter, label: 'Todos', count: res.data.length },
            ...ROLES.map((role) => ({ id: role as RoleFilter, label: roleInfo[role].plural, count: res.data.filter((u) => u.role === role).length })).filter((c) => c.count > 0),
            { id: 'inactive' as RoleFilter, label: 'Inactivos', count: res.data.filter((u) => !u.is_active).length },
          ]
          const q = normalize(query.trim())
          const visible = res.data
            .filter((u) => (filter === 'all' ? true : filter === 'inactive' ? !u.is_active : u.role === filter))
            .filter((u) => !q || normalize(u.name).includes(q) || normalize(u.email).includes(q) || (u.phone ?? '').replace(/\s/g, '').includes(q.replace(/\s/g, '')))
            .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name, 'es'))
          return (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <SearchField value={query} onChange={setQuery} placeholder="Buscar por nombre o correo" label="Buscar usuario" />
                <FilterChips label="Filtrar por rol" value={filter} onChange={setFilter} chips={chips} />
              </div>
              {visible.length === 0 ? (
                <NoMatches>Ningún usuario coincide con la búsqueda</NoMatches>
              ) : (
                <UsersTable users={visible} leagueName={leagueName} onEditClick={handleEditClick} onStatusClick={setStatusConfirm} />
              )}
            </div>
          )
        }}
      </QueryState>

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditUserDialog key={editingUser?.id ?? 'none'} open={editOpen} onOpenChange={setEditOpen} user={editingUser} />
      <UserStatusDialog open={!!statusConfirm} onOpenChange={() => setStatusConfirm(null)} user={statusConfirm} />
    </div>
  )
}
