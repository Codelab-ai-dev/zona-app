import { useState, type ReactNode } from 'react'
import { CheckCircle2, ClipboardCheck, Clock, Inbox, XCircle, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { PlayerRegistrationRequest } from '../types'
import { ReviewRequestDialog } from './review-request-dialog'

interface RequestsTableProps {
  requests: PlayerRegistrationRequest[]
  /** team id -> name */
  teamNames: Record<string, string>
  /** user id -> name */
  userNames?: Record<string, string>
  /** tournament id -> name; shown only when the league has several tournaments. */
  tournamentNames?: Record<string, string>
  isPending?: boolean
  onReview: (requestId: string, status: 'approved' | 'rejected', notes?: string) => Promise<boolean>
}

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

const statusInfo: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  pending: { label: 'Pendiente', icon: Clock, className: 'border-amber-400/30 bg-amber-400/10 text-amber-200' },
  approved: { label: 'Aprobada', icon: CheckCircle2, className: 'border-gol-400/30 bg-gol-400/10 text-gol-300' },
  rejected: { label: 'Rechazada', icon: XCircle, className: 'border-red-400/30 bg-red-400/10 text-red-300' },
}

/** Status with an icon and a word, never color alone. */
function StatusPill({ status }: { status: string }) {
  const info = statusInfo[status]
  if (!info) return <span className="text-xs text-white/60">{status}</span>
  const Icon = info.icon
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium', info.className)}>
      <Icon className="size-3" aria-hidden="true" />
      {info.label}
    </span>
  )
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** "hace 3 días" style age of a request, to spot the ones waiting longest. */
function age(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'Hoy'
  if (days === 1) return 'Hace 1 día'
  return `Hace ${days} días`
}

function JerseyBadge({ number }: { number: number }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-gol-400/25 bg-gol-400/10 font-display text-base font-extrabold tabular-nums text-gol-300" aria-hidden="true">
      {number}
    </span>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-white/50">{label}</dt>
      <dd className="truncate text-sm text-white/90">{children}</dd>
    </div>
  )
}

function SummaryTile({ label, value, icon: Icon, tone }: { label: string; value: number; icon: LucideIcon; tone: string }) {
  return (
    <div className={cn(panel, 'flex min-w-0 flex-col items-start gap-2 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4')}>
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-9', tone)}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold leading-none tabular-nums text-white">{value}</p>
        <p className="mt-1 truncate text-xs text-white/60">{label}</p>
      </div>
    </div>
  )
}

export function RequestsTable({ requests, teamNames, userNames, tournamentNames, isPending, onReview }: RequestsTableProps) {
  const [reviewing, setReviewing] = useState<PlayerRegistrationRequest | null>(null)
  // Oldest first: the one waiting longest is reviewed first.
  const pending = requests.filter((r) => r.status === 'pending').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const reviewed = requests.filter((r) => r.status !== 'pending')
  const approved = reviewed.filter((r) => r.status === 'approved').length
  const nameOf = (teamId: string) => teamNames[teamId] ?? ''
  const tournamentOf = (id: string) => (tournamentNames && Object.keys(tournamentNames).length > 1 ? tournamentNames[id] : undefined)

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <SummaryTile label="Por revisar" value={pending.length} icon={Clock} tone="bg-amber-400/10 text-amber-200" />
        <SummaryTile label="Aprobadas" value={approved} icon={CheckCircle2} tone="bg-gol-400/10 text-gol-300" />
        <SummaryTile label="Rechazadas" value={reviewed.length - approved} icon={XCircle} tone="bg-red-400/10 text-red-300" />
      </div>

      <section aria-labelledby="requests-pending-title" className="space-y-3">
        <h2 id="requests-pending-title" className="flex items-center gap-2 text-base font-semibold text-white sm:text-lg">
          <Clock className="size-4 text-amber-300" aria-hidden="true" />
          Pendientes de Revisión ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <div className={cn(panel, 'flex flex-col items-center border-dashed px-6 py-10 text-center')}>
            <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-gol-400/10 text-gol-300">
              <Inbox className="size-6" aria-hidden="true" />
            </span>
            <p className="font-medium text-white">No hay solicitudes pendientes</p>
            <p className="text-sm text-white/55">Cuando un equipo pida registrar a un jugador fuera de plazo, aparecerá aquí.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pending.map((request) => {
              const requester = userNames?.[request.requested_by]
              const tournament = tournamentOf(request.tournament_id)
              return (
                <li key={request.id}>
                  <article aria-label={request.player_name} className={cn(panel, 'flex h-full flex-col overflow-hidden shadow-[inset_3px_0_0_rgb(251_191_36/0.7)]')}>
                    <div className="flex-1 space-y-4 p-4 sm:p-5">
                      <div className="flex items-start gap-3">
                        <JerseyBadge number={request.jersey_number} />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-semibold text-white">{request.player_name}</h3>
                          <p className="text-sm text-white/60">
                            <span>{request.player_position}</span> · #{request.jersey_number}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <StatusPill status={request.status} />
                          <span className="text-[11px] text-white/50" title={formatDate(request.created_at)}>
                            {age(request.created_at)}
                          </span>
                        </div>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <Fact label="Equipo">{nameOf(request.team_id) || '—'}</Fact>
                        {requester && <Fact label="Solicitado por">{requester}</Fact>}
                        {tournament && <Fact label="Torneo">{tournament}</Fact>}
                      </dl>
                      <figure className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
                        <figcaption className="text-xs text-white/50">Justificación</figcaption>
                        <blockquote className="mt-1 text-sm text-white/85">{request.reason}</blockquote>
                      </figure>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 sm:px-5">
                      <span className="text-xs text-white/45">Solicitado: {formatDate(request.created_at)}</span>
                      <Button size="sm" className="h-9 border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300" onClick={() => setReviewing(request)}>
                        <ClipboardCheck className="size-4" aria-hidden="true" />
                        Revisar
                      </Button>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {reviewed.length > 0 && (
        <section aria-labelledby="requests-history-title" className="space-y-3">
          <h2 id="requests-history-title" className="text-base font-semibold text-white sm:text-lg">
            Historial de Solicitudes ({reviewed.length})
          </h2>
          <ul className={cn(panel, 'divide-y divide-white/10')}>
            {reviewed.map((request) => (
              <li key={request.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4 sm:px-5">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-xs font-bold tabular-nums text-white/70" aria-hidden="true">
                    {request.jersey_number}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{request.player_name}</p>
                    <p className="truncate text-xs text-white/55">
                      {[nameOf(request.team_id), request.player_position, tournamentOf(request.tournament_id)].filter(Boolean).join(' · ')}
                    </p>
                    {request.review_notes && (
                      <p className="mt-1 text-xs text-white/70">
                        <span className="text-white/45">Notas de revisión: </span>
                        <span>{request.review_notes}</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-11 sm:flex-col sm:items-end sm:gap-1 sm:pl-0">
                  <StatusPill status={request.status} />
                  <span className="text-[11px] text-white/45">Revisado: {request.reviewed_at ? formatDate(request.reviewed_at) : 'N/A'}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviewing && (
        <ReviewRequestDialog
          request={reviewing}
          teamName={nameOf(reviewing.team_id)}
          pending={Boolean(isPending)}
          onClose={() => setReviewing(null)}
          onReview={async (status, notes) => {
            // The dialog stays open (with the typed notes) when the API refuses.
            if (await onReview(reviewing.id, status, notes)) setReviewing(null)
          }}
        />
      )}
    </>
  )
}
