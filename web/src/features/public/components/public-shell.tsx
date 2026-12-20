import { ChevronRight, Home } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { ZonaGolLogo } from '@/components/brand/zona-logo'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/features/leagues/leagues-page'
import { cn } from '@/lib/utils'

/** Zona Gol public look: carbon surfaces with the Zona Gol green accent. */
export const panelClass = 'rounded-[20px] border border-slate-800 bg-slate-900'
export const navLinkClass =
  'inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400'
export const mutedText = 'text-slate-400'

export interface Crumb {
  to: string
  label: string
}

/**
 * Public page frame: sticky header with the Zona Gol logo and a breadcrumb
 * trail, content and footer. `back` is kept for callers that only know the
 * parent page; it renders as a one-step trail.
 */
export function PublicPage({ children, back, trail }: { children: ReactNode; back?: Crumb; trail?: Crumb[] }) {
  const crumbs = trail ?? (back ? [back] : [])
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-48 right-[-10%] h-[520px] w-[760px] rounded-full bg-gol-400/[0.06] blur-[130px]" />
        <div className="zona-grid absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>
      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-900/80 bg-slate-950/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 md:gap-3">
              <Link to="/" aria-label="Zona Gol, inicio" className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400">
                <ZonaGolLogo className="h-7 w-auto" />
              </Link>
              {crumbs.length > 0 && (
                <nav aria-label="Ruta de navegación" className="min-w-0">
                  <ol className="flex min-w-0 items-center gap-1 text-sm">
                    {crumbs.map((c) => (
                      <li key={c.to} className="flex min-w-0 items-center gap-1">
                        <ChevronRight className="size-4 shrink-0 text-slate-600" aria-hidden="true" />
                        <Link to={c.to} className="truncate rounded-md px-1 text-slate-400 transition-colors hover:text-gol-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400">
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
            </div>
            <Link to="/" className={cn(navLinkClass, 'shrink-0 px-2 sm:px-3')}>
              <Home className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Inicio</span>
              <span className="sr-only sm:hidden">Inicio</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 sm:px-6 md:pt-7 lg:px-8">{children}</main>
        <footer className="border-t border-slate-900 py-3 text-center">
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Zona Gol</p>
        </footer>
      </div>
    </div>
  )
}

/** League or team crest: the logo, or the initials on the Zona Gol gradient. */
export function Crest({ name, logo, className, solid = true }: { name: string; logo?: string | null; className?: string; solid?: boolean }) {
  return (
    <Avatar className={cn('size-10 shrink-0 rounded-xl border border-slate-700', className)}>
      {logo && <AvatarImage src={logo} alt="" className="object-cover" />}
      <AvatarFallback
        aria-hidden="true"
        className={cn('rounded-[inherit] font-display font-extrabold', solid ? 'gol-gradient text-slate-950' : 'bg-slate-800 text-gol-300')}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}

/**
 * Page header card: crest, eyebrow, the page h1, meta line and an optional
 * aside (stats, actions) that moves below on phones.
 */
export function PageHero({
  crest,
  eyebrow,
  title,
  children,
  aside,
}: {
  crest: ReactNode
  eyebrow?: ReactNode
  title: ReactNode
  children?: ReactNode
  aside?: ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-slate-800 bg-slate-900">
      <div aria-hidden="true" className="gol-stripes absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_65%)]" />
      <div aria-hidden="true" className="absolute -right-24 -top-24 size-80 rounded-full bg-gol-400/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between md:gap-8 md:p-8">
        <div className="flex min-w-0 items-center gap-4 md:gap-5">
          {crest}
          <div className="min-w-0">
            {eyebrow && <div className="mb-1 text-xs font-medium text-gol-300">{eyebrow}</div>}
            <h1 className="text-balance font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] text-white md:text-4xl">{title}</h1>
            {children && <div className="mt-2 text-sm text-slate-400">{children}</div>}
          </div>
        </div>
        {aside && <div className="relative shrink-0">{aside}</div>}
      </div>
    </div>
  )
}

/** Small figures shown in a hero aside. */
export function HeroStats({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="grid grid-cols-3 divide-x divide-slate-800 rounded-2xl border border-slate-800 bg-slate-950/60 backdrop-blur">
      {items.map((it) => (
        <div key={it.label} className="flex flex-col-reverse items-center px-4 py-3 text-center md:px-6">
          <dt className="text-[11px] uppercase tracking-wide text-slate-500">{it.label}</dt>
          <dd className="tabular font-display text-xl font-bold text-white md:text-2xl">{it.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Section title with the green Zona Gol accent icon. */
export function SectionHeading({ id, icon, children, count, action }: { id?: string; icon?: ReactNode; children: ReactNode; count?: number; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 md:mb-4">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-gol-400/20 bg-gol-400/10 text-gol-300 [&_svg]:size-4" aria-hidden="true">{icon}</span>}
        <h2 id={id} className="font-display text-lg font-bold text-white md:text-xl">{children}</h2>
        {count !== undefined && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{count}</span>}
      </div>
      {action}
    </div>
  )
}
