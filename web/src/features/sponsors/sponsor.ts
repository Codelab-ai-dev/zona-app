/** League sponsors, shared by the league admin panel and the public portal. */

export type SponsorTier = 'principal' | 'oro' | 'plata'

export const TIER_LABEL: Record<SponsorTier, string> = { principal: 'Principal', oro: 'Oro', plata: 'Plata' }

/** A sponsor as the league admin manages it (GET /leagues/{id}/sponsors/manage). */
export interface Sponsor {
  id: string
  league_id: string
  tournament_id: string | null
  name: string
  logo_url: string | null
  link_url: string | null
  description: string | null
  tier: SponsorTier
  starts_on: string | null
  ends_on: string | null
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

/** What the public portal receives (GET /leagues/{id}/sponsors). */
export type PublicSponsor = Pick<Sponsor, 'id' | 'tournament_id' | 'name' | 'logo_url' | 'link_url' | 'description' | 'tier'>

export interface SponsorList {
  data: Sponsor[]
  /** Plan limit: 5 on Zona-G Completo, 3 on Zona-G Web. */
  limit: number
  used: number
}

/** Body of POST /leagues/{id}/sponsors and PUT /sponsors/{id}: every field is written. */
export interface SponsorInput {
  name: string
  logo_url: string
  link_url: string
  description: string
  tier: SponsorTier
  tournament_id: string | null
  starts_on: string | null
  ends_on: string | null
  sort_order: number
  is_active: boolean
}

export function toSponsorInput(s: Sponsor): SponsorInput {
  return {
    name: s.name,
    logo_url: s.logo_url ?? '',
    link_url: s.link_url ?? '',
    description: s.description ?? '',
    tier: s.tier,
    tournament_id: s.tournament_id,
    starts_on: s.starts_on,
    ends_on: s.ends_on,
    sort_order: s.sort_order,
    is_active: s.is_active,
  }
}

export type SponsorStatus = 'Visible' | 'Pausado' | 'Programado' | 'Vencido'

/** Local calendar day as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Mirrors the API's public filter: active and within its dates. */
export function sponsorStatus(s: Pick<Sponsor, 'is_active' | 'starts_on' | 'ends_on'>, today = todayISO()): SponsorStatus {
  if (!s.is_active) return 'Pausado'
  if (s.starts_on && s.starts_on > today) return 'Programado'
  if (s.ends_on && s.ends_on < today) return 'Vencido'
  return 'Visible'
}

/** The link opens WhatsApp or the sponsor's site; text for screen readers. */
export function sponsorLinkLabel(s: Pick<Sponsor, 'name' | 'link_url'>): string {
  return s.link_url && /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(s.link_url)
    ? `Escribir por WhatsApp a ${s.name}`
    : `Visitar ${s.name}`
}
