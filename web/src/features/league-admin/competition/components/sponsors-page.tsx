import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Handshake, Info, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { ErrorState, LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { TIER_LABEL, sponsorStatus, toSponsorInput, type Sponsor, type SponsorStatus } from '@/features/sponsors/sponsor'
import { formatDate } from '@/features/public/format'
import { cn } from '@/lib/utils'

import { useDeleteSponsor, useLeague, useSponsors, useTournaments, useUpdateSponsor } from '../api'
import { SponsorForm } from './sponsor-form'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const iconButton = 'size-9 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-30'

const STATUS_TONE: Record<SponsorStatus, string> = {
  Visible: 'border-gol-400/30 bg-gol-400/10 text-gol-300',
  Pausado: 'border-white/15 bg-white/5 text-white/55',
  Programado: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  Vencido: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
}

const TIER_TONE: Record<Sponsor['tier'], string> = {
  principal: 'bg-gol-400 text-slate-950',
  oro: 'bg-amber-300/90 text-slate-950',
  plata: 'bg-slate-300 text-slate-950',
}

function validity(s: Sponsor): string | null {
  if (s.starts_on && s.ends_on) return `${formatDate(s.starts_on)} – ${formatDate(s.ends_on)}`
  if (s.starts_on) return `Desde ${formatDate(s.starts_on)}`
  if (s.ends_on) return `Hasta ${formatDate(s.ends_on)}`
  return null
}

export function SponsorsPage({ leagueId }: { leagueId: string }) {
  const sponsors = useSponsors(leagueId)
  const tournaments = useTournaments(leagueId)
  const league = useLeague(leagueId)
  const update = useUpdateSponsor(leagueId)
  const remove = useDeleteSponsor(leagueId)
  const [editing, setEditing] = useState<Sponsor | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Sponsor | null>(null)
  const [reordering, setReordering] = useState(false)

  const rows = sponsors.data?.data ?? []
  const limit = sponsors.data?.limit ?? 0
  const full = sponsors.data ? rows.length >= limit : false
  const busy = reordering || update.isPending

  const tournamentName = (id: string | null) => (id ? (tournaments.data?.data.find((t) => t.id === id)?.name ?? 'Un torneo') : null)

  /** Swaps a sponsor with its neighbour inside its tier and renumbers that tier. */
  const move = async (s: Sponsor, dir: -1 | 1) => {
    const group = rows.filter((r) => r.tier === s.tier)
    const i = group.findIndex((r) => r.id === s.id)
    const j = i + dir
    if (j < 0 || j >= group.length) return
    const next = [...group]
    const [moved] = next.splice(i, 1)
    if (!moved) return
    next.splice(j, 0, moved)
    setReordering(true)
    try {
      for (const [index, r] of next.entries()) {
        if (r.sort_order !== index) await update.mutateAsync({ id: r.id, data: { ...toSponsorInput(r), sort_order: index }, quiet: true })
      }
      toast.success('Orden actualizado')
    } catch {
      // The mutation shows the error toast; the list refetches.
    } finally {
      setReordering(false)
    }
  }

  const toggle = (s: Sponsor) =>
    update.mutate({ id: s.id, data: { ...toSponsorInput(s), is_active: !s.is_active }, quiet: true }, {
      onSuccess: () => toast.success(s.is_active ? `${s.name} ya no se muestra` : `${s.name} vuelve a mostrarse`),
    })

  return (
    <section aria-labelledby="sponsors-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="sponsors-title" className="text-xl font-bold text-white sm:text-2xl">
            Patrocinadores
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Se muestran en el portal público de tu liga y de sus torneos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {league.data && (
            <Button asChild variant="ghost" className="h-9 border border-white/15 bg-white/5 text-white hover:bg-white/10">
              <Link to={`/liga/${league.data.slug}`} target="_blank" rel="noopener">
                <ExternalLink className="mr-1.5 size-4" aria-hidden="true" />
                Ver en el portal
              </Link>
            </Button>
          )}
          <Button
            onClick={() => setEditing('new')}
            disabled={!sponsors.data || full}
            aria-describedby={full ? 'sponsors-limit' : undefined}
            className="h-9 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300"
          >
            <Plus className="mr-1.5 size-4" aria-hidden="true" />
            Nuevo patrocinador
          </Button>
        </div>
      </header>

      {sponsors.data && (
        <div
          id="sponsors-limit"
          className={cn(
            'flex items-start gap-3 rounded-xl border p-3 text-sm',
            full ? 'border-amber-400/25 bg-amber-400/10 text-amber-100/90' : 'border-white/10 bg-white/[0.03] text-white/70',
          )}
        >
          <Info className={cn('mt-0.5 size-4 shrink-0', full ? 'text-amber-300' : 'text-white/50')} aria-hidden="true" />
          <p>
            <strong className="tabular-nums text-white">
              {rows.length} de {limit}
            </strong>{' '}
            patrocinadores de tu plan.
            {full && (limit < 5 ? ' Elimina uno para agregar otro, o cambia a Zona-G Completo para tener hasta 5.' : ' Elimina uno para agregar otro.')}
          </p>
        </div>
      )}

      <section aria-labelledby="sponsors-list" className={panel}>
        <div className="border-b border-white/10 px-4 py-4 sm:px-5">
          <h2 id="sponsors-list" className="font-semibold text-white">
            Tus patrocinadores
          </h2>
          <p className="text-xs text-white/50">El Principal aparece destacado; Oro y Plata en la franja de logos. El orden se aplica dentro de cada nivel.</p>
        </div>

        {sponsors.isPending ? (
          <div className="p-5">
            <LoadingState label="Cargando patrocinadores..." />
          </div>
        ) : sponsors.isError ? (
          <div className="p-5">
            <ErrorState error={sponsors.error} onRetry={() => void sponsors.refetch()} />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-white/5" aria-hidden="true">
              <Handshake className="size-7 text-white/35" />
            </span>
            <p className="font-medium text-white/85">Aún no tienes patrocinadores</p>
            <p className="mt-1 max-w-sm text-sm text-white/50">Agrega los negocios que apoyan tu liga: aparecerán en la página pública que ven equipos y aficionados.</p>
            <Button onClick={() => setEditing('new')} className="mt-5 h-9 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <Plus className="mr-1.5 size-4" aria-hidden="true" />
              Agregar el primero
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {rows.map((s) => {
              const group = rows.filter((r) => r.tier === s.tier)
              const pos = group.findIndex((r) => r.id === s.id)
              const status = sponsorStatus(s)
              const dates = validity(s)
              return (
                <li key={s.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white">
                      {s.logo_url ? (
                        <img src={s.logo_url} alt="" className="size-full object-contain p-1.5" />
                      ) : (
                        <span className="font-display text-lg font-bold text-slate-400" aria-hidden="true">
                          {s.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-white">{s.name}</p>
                        <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-semibold', TIER_TONE[s.tier])}>{TIER_LABEL[s.tier]}</span>
                        <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-medium', STATUS_TONE[status])}>{status}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-white/50">
                        {tournamentName(s.tournament_id) ? `Solo en ${tournamentName(s.tournament_id)}` : 'Toda la liga'}
                        {dates && ` · ${dates}`}
                        {s.link_url && ` · ${s.link_url.replace(/^https:\/\//, '')}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <Button size="icon" variant="ghost" className={iconButton} disabled={busy || pos === 0} onClick={() => void move(s, -1)} aria-label={`Subir a ${s.name}`}>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button size="icon" variant="ghost" className={iconButton} disabled={busy || pos === group.length - 1} onClick={() => void move(s, 1)} aria-label={`Bajar a ${s.name}`}>
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                    <Button size="icon" variant="ghost" className={iconButton} disabled={busy} onClick={() => toggle(s)} aria-label={s.is_active ? `Pausar a ${s.name}` : `Mostrar a ${s.name}`}>
                      {s.is_active ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                    </Button>
                    <Button size="icon" variant="ghost" className={iconButton} onClick={() => setEditing(s)} aria-label={`Editar a ${s.name}`}>
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button size="icon" variant="ghost" className={cn(iconButton, 'hover:bg-red-500/10 hover:text-red-300')} onClick={() => setDeleting(s)} aria-label={`Eliminar a ${s.name}`}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {editing && (
        <SponsorForm
          leagueId={leagueId}
          sponsor={editing === 'new' ? undefined : editing}
          nextOrder={editing === 'new' ? rows.length : 0}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={deleting?.name ?? ''}
        consequences={['Deja de aparecer en el portal público', 'Se pierden su logo, enlace y fechas']}
        hint="Si solo quieres ocultarlo por un tiempo, usa Pausar."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </section>
  )
}
