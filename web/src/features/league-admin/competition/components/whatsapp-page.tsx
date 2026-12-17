import { AlertCircle, CheckCircle, Clock, Megaphone, MessageSquare, Plus, XCircle, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { ErrorState, LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { useLeagueUsers, useTournaments, useWhatsAppLinks } from '../api'
import { BroadcastDialog } from './broadcast-dialog'
import { WhatsAppForm } from './whatsapp-form'
import { WhatsAppRow } from './whatsapp-row'
import { whatsappRowGrid } from './whatsapp-ui'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

function StatTile({ label, value, icon: Icon, tone }: { label: string; value: number; icon: LucideIcon; tone: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-xs font-medium uppercase tracking-wide text-white/50">{label}</dt>
        <span className={cn('grid size-8 place-items-center rounded-lg', tone)} aria-hidden="true">
          <Icon className="size-4" />
        </span>
      </div>
      <dd className="mt-2 font-display text-2xl font-bold tabular-nums text-white">{value}</dd>
    </div>
  )
}

export function WhatsAppPage({ leagueId }: { leagueId: string }) {
  const [showForm, setShowForm] = useState(false)
  const [showBroadcast, setShowBroadcast] = useState(false)
  const links = useWhatsAppLinks(leagueId)
  const tournaments = useTournaments(leagueId)
  const users = useLeagueUsers(leagueId)
  const rows = links.data?.data ?? []
  const active = rows.filter((l) => l.is_active).length
  const missingTournament = rows.some((l) => !l.tournament_id && l.is_active)

  return (
    <section aria-labelledby="whatsapp-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="whatsapp-title" className="text-xl font-bold text-white sm:text-2xl">
            Gestión de WhatsApp
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Vincula números de WhatsApp con usuarios de tu liga</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowBroadcast(true)} className="h-9 flex-1 border border-white/15 bg-white/5 text-white hover:bg-white/10 sm:flex-none">
            <Megaphone className="mr-1.5 size-4" aria-hidden="true" />
            Enviar jornada
          </Button>
          <Button onClick={() => setShowForm(true)} className="h-9 flex-1 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300 sm:flex-none">
            <Plus className="mr-1.5 size-4" aria-hidden="true" />
            Nuevo Vínculo
          </Button>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total Vínculos" value={rows.length} icon={MessageSquare} tone="bg-white/5 text-white/70" />
        <StatTile label="Activos" value={active} icon={CheckCircle} tone="bg-gol-400/10 text-gol-300" />
        <StatTile label="Inactivos" value={rows.length - active} icon={XCircle} tone="bg-white/5 text-white/50" />
        <StatTile label="Con Interacciones" value={rows.filter((l) => l.last_interaction_at).length} icon={Clock} tone="bg-sky-400/10 text-sky-300" />
      </dl>

      {missingTournament && (
        <div className="flex gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          <p className="text-sm text-amber-100/85">
            <strong className="text-amber-200">Atención:</strong> Hay vínculos sin torneo asignado. El agente no podrá responder consultas de tabla, resultados o calendario sin un torneo configurado.
          </p>
        </div>
      )}

      <section aria-labelledby="wa-links" className={panel}>
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div>
            <h2 id="wa-links" className="font-semibold text-white">Vínculos</h2>
            <p className="text-xs text-white/50">Cada número recibe avisos y puede consultar al agente sobre su torneo.</p>
          </div>
        </div>

        {links.isPending ? (
          <div className="p-5">
            <LoadingState label="Cargando vínculos..." />
          </div>
        ) : links.isError ? (
          <div className="p-5">
            <ErrorState error={links.error} onRetry={() => void links.refetch()} />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-white/5" aria-hidden="true">
              <MessageSquare className="size-7 text-white/35" />
            </span>
            <p className="font-medium text-white/85">No hay vínculos de WhatsApp</p>
            <p className="mt-1 text-sm text-white/50">Crea el primer vínculo para empezar a usar el Agent Service</p>
          </div>
        ) : (
          <>
            <div
              className={cn(whatsappRowGrid, 'hidden border-b border-white/10 py-2.5 text-[11px] font-medium uppercase tracking-wide text-white/45 md:grid')}
              aria-hidden="true"
            >
              <span>Usuario</span>
              <span>Teléfono</span>
              <span>Rol y torneo</span>
              <span>Estado</span>
              <span className="text-right">Acciones</span>
            </div>
            <ul className="divide-y divide-white/5">
              {rows.map((link) => (
                <WhatsAppRow
                  key={link.id}
                  leagueId={leagueId}
                  link={link}
                  tournamentName={tournaments.data?.data.find((t) => t.id === link.tournament_id)?.name}
                  account={users.data?.data.find((u) => u.id === link.user_id)}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      {showBroadcast && <BroadcastDialog leagueId={leagueId} onClose={() => setShowBroadcast(false)} />}
      {showForm && <WhatsAppForm leagueId={leagueId} onClose={() => setShowForm(false)} />}
    </section>
  )
}
