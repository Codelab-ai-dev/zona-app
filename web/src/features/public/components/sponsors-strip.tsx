import { ExternalLink, Handshake } from 'lucide-react'
import type { ReactNode } from 'react'

import { sponsorLinkLabel, type PublicSponsor } from '@/features/sponsors/sponsor'
import { cn } from '@/lib/utils'

import { usePublicSponsors } from '../api'

/** Sponsor links leave the portal: marked as sponsored, without referrer. */
function SponsorLink({ sponsor, className, children }: { sponsor: PublicSponsor; className: string; children: ReactNode }) {
  if (!sponsor.link_url) return <div className={className}>{children}</div>
  return (
    <a
      href={sponsor.link_url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      aria-label={sponsorLinkLabel(sponsor)}
      className={cn(className, 'transition-colors hover:border-gol-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400')}
    >
      {children}
    </a>
  )
}

/** Logo on a white plate; without one, the initial (the name is shown beside it). */
function Logo({ sponsor, className }: { sponsor: PublicSponsor; className: string }) {
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white', className)}>
      {sponsor.logo_url ? (
        <img src={sponsor.logo_url} alt={`Logo de ${sponsor.name}`} loading="lazy" decoding="async" className="size-full object-contain p-2" />
      ) : (
        <span className="font-display text-3xl font-bold text-slate-400" aria-hidden="true">
          {sponsor.name.charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  )
}

/**
 * Sponsors of the league (and of the tournament, when given) on the public
 * portal. Renders nothing while loading, on error or without sponsors: they
 * are secondary to the sporting data.
 */
export function SponsorsStrip({ leagueId, tournamentId }: { leagueId: string | undefined; tournamentId?: string }) {
  const sponsors = usePublicSponsors(leagueId, tournamentId)
  const rows = sponsors.data?.data ?? []
  if (rows.length === 0) return null

  const principal = rows.filter((s) => s.tier === 'principal')
  const others = rows.filter((s) => s.tier !== 'principal')

  return (
    <section aria-labelledby="sponsors-heading" className="rounded-3xl border border-slate-800 bg-slate-900/60 p-4 md:p-5">
      <h2 id="sponsors-heading" className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <Handshake className="size-4 text-gol-400" aria-hidden="true" />
        Patrocinadores
      </h2>

      {principal.length > 0 && (
        <ul className={cn('grid gap-3', principal.length > 1 && 'md:grid-cols-2', others.length > 0 && 'mb-3')}>
          {principal.map((s) => (
            <li key={s.id}>
              <SponsorLink sponsor={s} className="flex h-full items-center gap-4 rounded-2xl border border-gol-400/25 bg-gradient-to-r from-gol-400/10 to-transparent p-3 md:p-4">
                <Logo sponsor={s} className="size-20 md:size-24" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-gol-300">Patrocinador principal</span>
                  <span className="mt-0.5 block font-display text-lg font-bold text-white md:text-xl">{s.name}</span>
                  {s.description && <span className="mt-1 line-clamp-2 block text-sm text-slate-300">{s.description}</span>}
                </span>
                {s.link_url && <ExternalLink className="size-4 shrink-0 text-slate-500" aria-hidden="true" />}
              </SponsorLink>
            </li>
          ))}
        </ul>
      )}

      {others.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {others.map((s) => {
            const oro = s.tier === 'oro'
            return (
              <li key={s.id}>
                {s.logo_url ? (
                  <SponsorLink sponsor={s} className={cn('flex flex-col items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-2 text-center', oro ? 'w-28 md:w-32' : 'w-24')}>
                    <Logo sponsor={s} className={oro ? 'size-20 md:size-24' : 'size-16'} />
                    <span className="line-clamp-1 w-full text-xs text-slate-300">{s.name}</span>
                  </SponsorLink>
                ) : (
                  // Without a logo the name is the mark: it wraps instead of being clipped.
                  <SponsorLink
                    sponsor={s}
                    className={cn(
                      'flex max-w-[11rem] items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/60 px-4 text-center font-display font-bold leading-tight text-white [overflow-wrap:break-word]',
                      oro ? 'min-h-24 min-w-28 text-sm md:min-h-28 md:min-w-32 md:text-base' : 'min-h-20 min-w-24 text-xs',
                    )}
                  >
                    {s.name}
                  </SponsorLink>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
