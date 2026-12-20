import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { mockApi, renderWithProviders, requestsTo } from '@/test/render'

import { LeagueDirectory } from './league-directory'
import { apiError, league, league2, page, team, team2, tournament } from './fixtures'

const auth = vi.hoisted(() => ({ value: { status: 'anonymous', profile: null } as { status: string; profile: { role: string } | null } }))
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => auth.value }))

const baseHandlers = {
  'GET /leagues': { body: { data: [league, league2], page } },
  'GET /teams': { body: { data: [team, team2], page } },
  'GET /leagues/l1/tournaments': { body: { data: [tournament], page } },
  'GET /leagues/l2/tournaments': { body: { data: [], page } },
}

describe('LeagueDirectory', () => {
  it('redirects authenticated visitors of / to the dashboard, but not while loading', async () => {
    mockApi(baseHandlers)
    auth.value = { status: 'loading', profile: null }
    const { unmount } = renderWithProviders(<LeagueDirectory />, { route: '/' })
    expect(await screen.findByRole('heading', { name: 'Liga Norte', level: 3 })).toBeInTheDocument()
    unmount()

    auth.value = { status: 'authenticated', profile: { role: 'team_owner' } }
    renderWithProviders(
      <Routes>
        <Route path="/" element={<LeagueDirectory />} />
        <Route path="/dashboard" element={<p>Panel</p>} />
      </Routes>,
      { route: '/' },
    )
    expect(await screen.findByText('Panel')).toBeInTheDocument()
    auth.value = { status: 'anonymous', profile: null }
  })

  it('has one h1 and links each league to its page', async () => {
    mockApi(baseHandlers)
    renderWithProviders(<LeagueDirectory />)

    expect(await screen.findByRole('heading', { name: 'Liga Norte', level: 3 })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const link = screen.getByRole('link', { name: /ver liga.*liga norte/i })
    expect(link).toHaveAttribute('href', '/liga/liga-norte')
  })

  it('is branded Zona Gol only, without Zona OS or Zona Play', async () => {
    mockApi(baseHandlers)
    renderWithProviders(<LeagueDirectory />)

    expect(await screen.findByRole('heading', { name: 'Liga Norte', level: 3 })).toBeInTheDocument()
    expect(screen.getAllByAltText('Zona Gol').length).toBeGreaterThan(0)
    expect(screen.queryByText(/zona os/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /zona play/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/próximamente/i)).not.toBeInTheDocument()
  })

  it('shows team count and running tournament for the current league only', async () => {
    const fetchMock = mockApi(baseHandlers)
    renderWithProviders(<LeagueDirectory />)

    expect(await screen.findByText('Torneo Apertura')).toBeInTheDocument()
    const current = screen.getByRole('group', { name: /1 de 2: Liga Norte/ })
    await waitFor(() => expect(within(current).getByText('Equipos').nextElementSibling).toHaveTextContent('2'))
    expect(within(current).getByText('Torneo en curso')).toBeInTheDocument()
    // N+1 guard: 2 leagues, but stats requested only for the slide in view.
    expect(requestsTo(fetchMock, 'GET /teams')).toHaveLength(1)
    expect(requestsTo(fetchMock, 'GET /leagues/l1/tournaments')).toHaveLength(1)
    expect(requestsTo(fetchMock, 'GET /leagues/l2/tournaments')).toHaveLength(0)
    const teamCall = fetchMock.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/teams'))
    expect(teamCall).toContain('league_id=l1')
  })

  it('arrows and dots are keyboard operable and load stats lazily', async () => {
    const fetchMock = mockApi(baseHandlers)
    const { user } = renderWithProviders(<LeagueDirectory />)
    await screen.findByText('Torneo Apertura')

    const next = screen.getAllByRole('button', { name: 'Siguiente liga' })[0]!
    next.focus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(requestsTo(fetchMock, 'GET /leagues/l2/tournaments')).toHaveLength(1))
    expect(requestsTo(fetchMock, 'GET /teams')).toHaveLength(2)
    // Only the visible slide is reachable (hidden ones are inert).
    const slides = screen.getAllByRole('group', { hidden: true })
    expect(slides[0]).toHaveAttribute('inert')
    expect(slides[1]).not.toHaveAttribute('inert')
    expect(screen.getByRole('button', { name: 'Ir a Liga Sur' })).toHaveAttribute('aria-current', 'true')
    expect(await within(slides[1]!).findByText('Sin torneo en curso por ahora')).toBeInTheDocument()

    await user.keyboard('{Enter}') // focus is still on "next": wraps to first league
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ir a Liga Norte' })).toHaveAttribute('aria-current', 'true'))

    screen.getAllByRole('button', { name: 'Liga anterior' })[0]!.focus()
    await user.keyboard(' ')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ir a Liga Sur' })).toHaveAttribute('aria-current', 'true'))
  })

  it('advances on its own until the visitor pauses it', async () => {
    // Fake timers from the start so the autoplay timeout is a fake one.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      mockApi(baseHandlers)
      renderWithProviders(<LeagueDirectory />)
      await screen.findByText('Torneo Apertura')
      expect(screen.getByRole('button', { name: 'Ir a Liga Norte' })).toHaveAttribute('aria-current', 'true')

      act(() => vi.advanceTimersByTime(6000))
      expect(screen.getByRole('button', { name: 'Ir a Liga Sur' })).toHaveAttribute('aria-current', 'true')

      fireEvent.click(screen.getByRole('button', { name: 'Pausar el carrusel' }))
      act(() => vi.advanceTimersByTime(12000))
      expect(screen.getByRole('button', { name: 'Ir a Liga Sur' })).toHaveAttribute('aria-current', 'true')
      expect(screen.getByRole('button', { name: 'Reanudar el carrusel' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not play on its own with reduced motion', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    try {
      mockApi(baseHandlers)
      renderWithProviders(<LeagueDirectory />)
      expect(await screen.findByRole('button', { name: 'Reanudar el carrusel' })).toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shows a dash instead of the team count when the stats request fails', async () => {
    mockApi({ ...baseHandlers, 'GET /teams': { status: 500, body: apiError('boom') } })
    renderWithProviders(<LeagueDirectory />)

    await screen.findByText('Torneo Apertura')
    const current = screen.getByRole('group', { name: /1 de 2: Liga Norte/ })
    await waitFor(() => expect(within(current).getByText('Equipos').nextElementSibling).toHaveTextContent('—'))
  })

  it('is a single league without arrows, dots or pause', async () => {
    mockApi({ ...baseHandlers, 'GET /leagues': { body: { data: [league], page } } })
    renderWithProviders(<LeagueDirectory />)

    expect(await screen.findByRole('heading', { name: 'Liga Norte', level: 3 })).toBeInTheDocument()
    expect(screen.getByText('1 liga activa')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /siguiente liga|pausar/i })).not.toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    mockApi({ 'GET /leagues': { body: { data: [], page } } })
    renderWithProviders(<LeagueDirectory />)

    expect(await screen.findByText('No hay ligas disponibles')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Siguiente liga' })).not.toBeInTheDocument()
  })

  it('retries GET /leagues from the error state', async () => {
    const fetchMock = mockApi({ 'GET /leagues': { status: 500, body: apiError('Error interno del servidor') } })
    const { user } = renderWithProviders(<LeagueDirectory />)

    expect(await within(await screen.findByRole('alert')).findByText('Error interno del servidor')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(requestsTo(fetchMock, 'GET /leagues')).toHaveLength(2))
  })
})
