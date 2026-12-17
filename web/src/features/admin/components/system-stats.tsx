import { AlertTriangle, ArrowRight, CheckCircle2, Shield, Target, Trophy, UserCog, Users, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { EmptyState, LoadingState } from '@/components/states'
import { cn } from '@/lib/utils'

import { useAdminLeagues, useSystemStats } from '../api'
import type { Count, League } from '../types'
import { PageHeader, StatusPill, formatDay, initials, panel } from './admin-ui'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Share of active records as a thin meter; the numbers beside it carry the value. */
function Meter({ count }: { count: Count }) {
  const pct = count.total > 0 ? Math.round((count.active / count.total) * 100) : 0
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
      <div className="h-full rounded-full bg-gol-400" style={{ width: `${pct}%` }} />
    </div>
  )
}

function KpiTile({ title, count, icon: Icon, inactiveWord }: { title: string; count: Count; icon: LucideIcon; inactiveWord: string }) {
  const inactive = count.total - count.active
  return (
    <section aria-label={title} className={cn(panel, 'p-4 sm:p-5')}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm text-white/70">{title}</h3>
        <span className="flex size-8 items-center justify-center rounded-lg bg-gol-400/10 text-gol-300">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="font-display text-3xl font-extrabold tabular-nums text-white sm:text-4xl">{count.active}</span>
        <span className="text-sm tabular-nums text-white/50">/{count.total}</span>
      </p>
      <div className="mt-3 space-y-1.5">
        <Meter count={count} />
        <p className="text-xs text-white/60">{inactive === 0 ? 'Todos activos' : `${inactive} ${inactiveWord}`}</p>
      </div>
    </section>
  )
}

function LeagueRow({ league }: { league: League }) {
  return (
    <li className="flex items-center gap-3 py-3">
      {league.logo ? (
        <img src={league.logo} alt="" className="size-10 shrink-0 rounded-lg bg-white/5 object-contain" />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gol-400/10 text-sm font-bold text-gol-300" aria-hidden="true">
          {initials(league.name)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{league.name}</p>
        <p className="truncate text-xs text-white/50">
          /{league.slug} · Creada el {formatDay(league.created_at)}
        </p>
      </div>
      <span className="hidden text-xs text-white/60 sm:inline">{league.product_mode === 'full' ? 'Completo' : 'Web'}</span>
      <StatusPill active={league.is_active} feminine />
    </li>
  )
}

/** System-wide statistics from GET /admin/stats (counted server-side). */
export function SystemStats() {
  const stats = useSystemStats()
  const leagues = useAdminLeagues({ limit: 100 })

  const recentLeagues = [...(leagues.data?.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)

  if (stats.isPending) return <LoadingState label="Cargando estadísticas…" />

  if (stats.isError) {
    return <EmptyState title="No se pudieron cargar las estadísticas" description="Intenta nuevamente para ver los datos del sistema." />
  }

  const data = stats.data
  const inactiveLeagues = data.leagues.total - data.leagues.active
  const inactiveUsers = data.users.total - data.users.active
  const attention = [
    inactiveLeagues > 0 && { text: `${plural(inactiveLeagues, 'liga inactiva', 'ligas inactivas')}: no aparecen en el portal público.`, to: '/admin/ligas', cta: 'Revisar ligas' },
    inactiveUsers > 0 && { text: `${plural(inactiveUsers, 'usuario inactivo', 'usuarios inactivos')}: no pueden entrar al sistema.`, to: '/admin/usuarios', cta: 'Revisar usuarios' },
  ].filter((a): a is { text: string; to: string; cta: string } => !!a)

  return (
    <div className="space-y-6">
      <PageHeader title="Estadísticas del Sistema" subtitle="Resumen general de todas las ligas de Zona Gol" />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <KpiTile title="Ligas" count={data.leagues} icon={Trophy} inactiveWord="inactivas" />
        <KpiTile title="Torneos" count={data.tournaments} icon={Target} inactiveWord="inactivos" />
        <KpiTile title="Equipos" count={data.teams} icon={Shield} inactiveWord="inactivos" />
        <KpiTile title="Jugadores" count={data.players} icon={Users} inactiveWord="inactivos" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section aria-labelledby="admin-users-title" className={cn(panel, 'p-4 sm:p-5')}>
          <div className="flex items-center justify-between">
            <h3 id="admin-users-title" className="flex items-center gap-2 text-base font-semibold text-white">
              <UserCog className="size-4 text-gol-300" aria-hidden="true" />
              Usuarios
            </h3>
            <Link to="/admin/usuarios" className="text-xs text-gol-300 hover:text-gol-200">
              Gestionar
            </Link>
          </div>
          <dl className="mt-4">
            <div>
              <dt className="text-xs text-white/60">Activos / total</dt>
              <dd className="mt-1 font-display text-3xl font-extrabold tabular-nums text-white">{`${data.users.active}/${data.users.total}`}</dd>
            </div>
          </dl>
          <div className="mt-2">
            <Meter count={data.users} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <dd className="text-xl font-bold tabular-nums text-white">{data.league_admins}</dd>
              <dt className="text-[11px] text-white/60">Administradores de liga</dt>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <dd className="text-xl font-bold tabular-nums text-white">{data.team_owners}</dd>
              <dt className="text-[11px] text-white/60">Propietarios de equipo</dt>
            </div>
          </dl>
        </section>

        <section aria-labelledby="admin-recent-title" className={cn(panel, 'p-4 sm:p-5 lg:col-span-2')}>
          <div className="flex items-center justify-between">
            <h3 id="admin-recent-title" className="text-base font-semibold text-white">
              Ligas Recientes
            </h3>
            <Link to="/admin/ligas" className="inline-flex items-center gap-1 text-xs text-gol-300 hover:text-gol-200">
              Ver todas <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </div>
          {recentLeagues.length > 0 ? (
            <ul className="mt-2 divide-y divide-white/10">
              {recentLeagues.map((league) => (
                <LeagueRow key={league.id} league={league} />
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-white/50">No hay ligas registradas</p>
          )}
        </section>
      </div>

      <section aria-labelledby="admin-attention-title" className={cn(panel, 'p-4 sm:p-5')}>
        <h3 id="admin-attention-title" className="text-base font-semibold text-white">
          Pendientes
        </h3>
        {attention.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
            <CheckCircle2 className="size-4 text-gol-300" aria-hidden="true" />
            Todo en orden: todas las ligas y usuarios están activos.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {attention.map((a) => (
              <li key={a.to} className="flex flex-col gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm text-white/80">
                  <AlertTriangle className="size-4 shrink-0 text-amber-300" aria-hidden="true" />
                  {a.text}
                </span>
                <Link to={a.to} className="text-xs font-medium text-amber-200 hover:text-amber-100">
                  {a.cta}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
