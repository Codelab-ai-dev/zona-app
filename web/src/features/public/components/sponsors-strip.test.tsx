import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PublicSponsor } from '@/features/sponsors/sponsor'
import { mockApi, renderWithProviders, requestsTo } from '@/test/render'

import { SponsorsStrip } from './sponsors-strip'

const route = 'GET /leagues/league-1/sponsors'
const sp = (over: Partial<PublicSponsor>): PublicSponsor => ({
  id: 'x',
  tournament_id: null,
  name: 'Tienda',
  logo_url: null,
  link_url: null,
  description: null,
  tier: 'oro',
  ...over,
})
const listOf = (data: PublicSponsor[]) => ({ body: { data, page: { limit: data.length, offset: 0, total: data.length } } })

describe('SponsorsStrip', () => {
  it('highlights the principal sponsor and lists the others with safe links', async () => {
    mockApi({
      [route]: listOf([
        sp({ id: 'p', name: 'Gran Patrocinador', tier: 'principal', description: 'Uniformes', link_url: 'https://gran.mx', logo_url: 'https://zonagolapp.com/media/league/a.png' }),
        sp({ id: 'o', name: 'Tacos Oro', tier: 'oro', link_url: 'https://wa.me/525512345678' }),
        sp({ id: 's', name: 'Farmacia Plata', tier: 'plata' }),
      ]),
    })
    renderWithProviders(<SponsorsStrip leagueId="league-1" />)

    expect(await screen.findByRole('heading', { name: 'Patrocinadores' })).toBeInTheDocument()
    expect(screen.getByText('Patrocinador principal')).toBeInTheDocument()
    expect(screen.getByAltText('Logo de Gran Patrocinador')).toHaveAttribute('src', 'https://zonagolapp.com/media/league/a.png')

    const principal = screen.getByRole('link', { name: 'Visitar Gran Patrocinador' })
    expect(principal).toHaveAttribute('href', 'https://gran.mx')
    expect(principal).toHaveAttribute('target', '_blank')
    expect(principal).toHaveAttribute('rel', 'sponsored noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Escribir por WhatsApp a Tacos Oro' })).toBeInTheDocument()
    // Without a link the sponsor is shown but is not a link.
    expect(screen.getAllByText('Farmacia Plata').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /Farmacia Plata/ })).not.toBeInTheDocument()
  })

  it('asks for the tournament sponsors on a tournament page', async () => {
    const fetchMock = mockApi({ [route]: listOf([sp({})]) })
    renderWithProviders(<SponsorsStrip leagueId="league-1" tournamentId="tour-1" />)

    expect(await screen.findByRole('heading', { name: 'Patrocinadores' })).toBeInTheDocument()
    const [input] = fetchMock.mock.calls[0] ?? []
    expect(new URL(String(input), 'http://localhost').searchParams.get('tournament_id')).toBe('tour-1')
    expect(requestsTo(fetchMock, route)).toHaveLength(1)
  })

  it('renders nothing without sponsors or on error', async () => {
    const fetchMock = mockApi({ [route]: listOf([]) })
    const { unmount } = renderWithProviders(<SponsorsStrip leagueId="league-1" />)
    await waitFor(() => expect(requestsTo(fetchMock, route)).toHaveLength(1))
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('heading', { name: 'Patrocinadores' })).not.toBeInTheDocument()
    unmount()

    const failing = mockApi({ [route]: { status: 500, body: { error: { code: 'internal', message: 'x' } } } })
    renderWithProviders(<SponsorsStrip leagueId="league-1" />)
    await waitFor(() => expect(requestsTo(failing, route).length).toBeGreaterThan(0))
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('heading', { name: 'Patrocinadores' })).not.toBeInTheDocument()
  })
})
