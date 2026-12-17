import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { area as adminArea } from '@/features/admin/routes'
import { area as teamOwnerArea } from '@/features/team-owner/routes'
import { renderWithProviders } from '@/test/render'

import type { NavItem } from '../area'
import { DashboardLayout } from './dashboard-layout'
import { gateTabs, orderTabs } from './dashboard-nav'
import type { LeagueCapabilities } from './league-capabilities'

const auth: { role: string } = { role: 'league_admin' }
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ status: 'authenticated', profile: { id: 'u1', name: 'Ana', role: auth.role }, signIn: vi.fn(), signOut: vi.fn() }),
}))

const caps: { current: LeagueCapabilities } = { current: makeCaps([], []) }
vi.mock('./league-capabilities', () => ({ useLeagueCapabilities: () => caps.current }))

function makeCaps(features: string[], formats: string[], mode: 'full' | 'web_only' = 'full'): LeagueCapabilities {
  return {
    leagues: [{ id: 'l1', name: 'Liga', product_mode: mode } as LeagueCapabilities['leagues'][number]],
    has: (f) => features.includes(f),
    formats: new Set(formats),
    loading: false,
  }
}

const item = (to: string, label = to): NavItem => ({ to, label, roles: ['league_admin'] })
const nav: NavItem[] = [
  item('/liga-admin/tabla', 'Tabla'),
  item('/liga-admin', 'Mi liga'),
  item('/liga-admin/calendario', 'Calendario'),
  item('/liga-admin/finanzas', 'Finanzas'),
  item('/liga-admin/qr-batch', 'QR'),
  item('/liga-admin/grupos', 'Grupos'),
  { to: '/admin', label: 'Administración', roles: ['super_admin'] },
]

describe('dashboard navigation', () => {
  beforeEach(() => {
    caps.current = makeCaps([], ['league'])
    auth.role = 'league_admin'
  })

  it('places Resultados right after Calendario, as in the original', () => {
    const labels = orderTabs([item('/liga-admin/resultados', 'R'), item('/liga-admin/tabla'), item('/liga-admin/calendario')]).map((i) => i.label)
    expect(labels).toEqual(['Calendario', 'Resultados', 'Posiciones'])
  })

  it('orders tabs with the original labels, keeping unknown routes last', () => {
    expect(orderTabs([item('/liga-admin/tabla'), item('/liga-admin'), item('/otra', 'Otra')]).map((i) => i.label)).toEqual([
      'Resumen',
      'Posiciones',
      'Otra',
    ])
  })

  it('gives the team owner one header tab per section, like the league admin', () => {
    const tabs = orderTabs(teamOwnerArea.nav ?? [])
    expect(tabs.map((i) => i.label)).toEqual([
      'Resumen',
      'Posiciones',
      'Calendario',
      'Estadísticas',
      'Goleadores',
      'Jugadores',
      'Cuerpo Técnico',
      'Mi Equipo',
      'Uniformes',
      'Configuración',
      'Solicitudes',
    ])
    expect(tabs[0]?.to).toBe('/mi-equipo')
    expect(tabs.every((i) => i.roles.length === 1 && i.roles[0] === 'team_owner')).toBe(true)
  })

  it('shows the team owner sections as header tabs', () => {
    auth.role = 'team_owner'
    renderWithProviders(<DashboardLayout nav={[...nav, ...(teamOwnerArea.nav ?? [])]}>contenido</DashboardLayout>, { route: '/mi-equipo/jugadores' })

    const tabs = screen.getByRole('navigation', { name: 'Panel' })
    expect(within(tabs).getByRole('link', { name: 'Jugadores' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Resumen' })).toHaveAttribute('href', '/mi-equipo')
    expect(within(tabs).queryByRole('link', { name: 'Posiciones' })).toHaveAttribute('href', '/mi-equipo/posiciones')
    expect(within(tabs).queryByRole('link', { name: 'Calendario' })).toHaveAttribute('href', '/mi-equipo/calendario')
    expect(within(tabs).queryByRole('link', { name: 'Administración' })).not.toBeInTheDocument()
  })

  it('shows the super admin sections as header tabs, without Zona Play', () => {
    auth.role = 'super_admin'
    const play: NavItem = { to: '/play/admin', label: 'Zona Play', roles: ['league_admin', 'super_admin'] }
    renderWithProviders(<DashboardLayout nav={[...(adminArea.nav ?? []), play]}>contenido</DashboardLayout>, { route: '/admin/usuarios' })

    const tabs = screen.getByRole('navigation', { name: 'Panel' })
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual(['Resumen', 'Ligas', 'Usuarios', 'App Móvil'])
    expect(within(tabs).getByRole('link', { name: 'Usuarios' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Resumen' })).toHaveAttribute('href', '/admin')
    expect(within(tabs).getByRole('link', { name: 'App Móvil' })).toHaveAttribute('href', '/admin/app-movil')
  })

  it('hides tabs the leagues cannot use, like the original', () => {
    const labels = (c: LeagueCapabilities) => gateTabs(orderTabs(nav.slice(0, 6)), c).map((i) => i.label)
    expect(labels(makeCaps([], ['league']))).toEqual(['Resumen', 'Calendario', 'Posiciones'])
    expect(labels(makeCaps(['finance', 'qr_codes'], ['group_knockout']))).toEqual([
      'Resumen',
      'Grupos',
      'Calendario',
      'Posiciones',
      'Gestión QR',
      'Finanzas',
    ])
  })

  it('shows greeting, role, plan and only the tabs allowed', () => {
    renderWithProviders(<DashboardLayout nav={nav}>contenido</DashboardLayout>, { route: '/liga-admin' })

    expect(screen.getByText('Hola, Ana')).toBeInTheDocument()
    expect(screen.getByText('Administrador de Liga')).toBeInTheDocument()
    expect(screen.getByText(/Zona-G Completo/)).toBeInTheDocument()
    const tabs = screen.getByRole('navigation', { name: 'Panel' })
    expect(within(tabs).getByRole('link', { name: 'Posiciones' })).toHaveAttribute('href', '/liga-admin/tabla')
    expect(within(tabs).getByRole('link', { name: 'Resumen' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).queryByRole('link', { name: 'Finanzas' })).not.toBeInTheDocument()
    expect(within(tabs).queryByRole('link', { name: 'Administración' })).not.toBeInTheDocument()
  })

  it('offers the app download only when the league has the mobile app', () => {
    const { unmount } = renderWithProviders(<DashboardLayout nav={nav}>x</DashboardLayout>, { route: '/liga-admin' })
    expect(screen.queryByRole('button', { name: 'App Móvil' })).not.toBeInTheDocument()
    unmount()

    caps.current = makeCaps(['mobile_app'], ['league'])
    renderWithProviders(<DashboardLayout nav={nav}>x</DashboardLayout>, { route: '/liga-admin' })
    expect(screen.getByRole('button', { name: 'App Móvil' })).toBeInTheDocument()
  })

  it('jumps to a section from the Ctrl+K palette', async () => {
    const { user } = renderWithProviders(<DashboardLayout nav={nav}>contenido</DashboardLayout>, { route: '/liga-admin' })
    await user.keyboard('{Control>}k{/Control}')
    const palette = await screen.findByRole('dialog', { name: 'Ir a una sección' })
    await user.type(within(palette).getByRole('combobox'), 'posic')
    await user.click(within(palette).getByRole('option', { name: /Posiciones/ }))

    const tabs = screen.getByRole('navigation', { name: 'Panel' })
    expect(within(tabs).getByRole('link', { name: 'Posiciones' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('dialog', { name: 'Ir a una sección' })).not.toBeInTheDocument()
  })

  it('opens the section palette from its button and lists only allowed sections', async () => {
    const { user } = renderWithProviders(<DashboardLayout nav={nav}>contenido</DashboardLayout>, { route: '/liga-admin' })
    await user.click(screen.getByRole('button', { name: /Buscar sección/ }))
    const palette = await screen.findByRole('dialog', { name: 'Ir a una sección' })
    expect(within(palette).getByRole('option', { name: /Resumen/ })).toHaveTextContent('Actual')
    expect(within(palette).queryByRole('option', { name: /Finanzas/ })).not.toBeInTheDocument()
  })

  it('opens the mobile menu from an accessible button', async () => {
    const { user } = renderWithProviders(<DashboardLayout nav={nav}>contenido</DashboardLayout>, { route: '/liga-admin' })
    await user.click(screen.getByRole('button', { name: 'Abrir menú' }))
    expect(await screen.findByRole('dialog', { name: /Zona Gol/ })).toBeInTheDocument()
  })
})
