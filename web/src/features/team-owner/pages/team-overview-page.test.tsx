import { screen, within } from '@testing-library/react'
import { describe, it, expect } from 'vitest'

import { mockApi, renderWithProviders } from '@/test/render'
import { TeamOverviewPage } from './team-overview-page'

const mockTeamId = 'team-123'
const mockTeam = {
  id: mockTeamId,
  name: 'Águilas FC',
  slug: 'aguilas-fc',
  league_id: 'league-1',
  owner_id: 'owner-1',
  is_active: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}
const mockTeamStats = {
  id: 'stat-1',
  team_id: mockTeamId,
  tournament_id: 'tournament-1',
  league_id: 'league-1',
  matches_played: 10,
  matches_won: 7,
  matches_drawn: 2,
  matches_lost: 1,
  goals_for: 25,
  goals_against: 8,
  goal_difference: 17,
  points: 23,
  clean_sheets: 4,
  yellow_cards: 12,
  red_cards: 1,
  points_adjustment: 0,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

const T = 'GET /teams/team-123'
const statsBody = (data: unknown[]) => ({ body: { data, page: { limit: 10, offset: 0 } } })
const list = (data: unknown[]) => ({ body: { data, page: { limit: 100, offset: 0 } } })

const match = (over: Record<string, unknown>) => ({
  id: 'm',
  tournament_id: 'tournament-1',
  home_team_id: mockTeamId,
  away_team_id: 'rival-1',
  home_score: 0,
  away_score: 0,
  match_date: '2024-01-01T00:00:00Z',
  status: 'finished',
  phase: 'regular',
  is_published: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...over,
})

const matches = [
  match({ id: 'm1', round: 1, match_date: '2024-02-01T00:00:00Z', home_score: 2, away_score: 0, away_team: { id: 'rival-1', name: 'Tigres FC', slug: 't' } }),
  match({ id: 'm2', round: 2, match_date: '2024-02-08T00:00:00Z', home_team_id: 'rival-2', away_team_id: mockTeamId, home_score: 3, away_score: 1, home_team: { id: 'rival-2', name: 'Pumas', slug: 'p' } }),
  match({ id: 'm3', round: 3, match_date: '2024-02-15T00:00:00Z', home_score: 1, away_score: 1, away_team: { id: 'rival-3', name: 'Leones', slug: 'l' } }),
  match({ id: 'm4', round: 4, match_date: '2024-02-22T00:00:00Z', home_score: 4, away_score: 0, is_published: false }),
  match({ id: 'm5', round: 5, match_date: '2024-03-01T00:00:00Z', status: 'scheduled', match_time: '18:30:00', field_number: 2, home_team_id: 'rival-4', away_team_id: mockTeamId, home_team: { id: 'rival-4', name: 'Halcones', slug: 'h' } }),
  match({ id: 'm6', round: 6, match_date: '2024-03-08T00:00:00Z', status: 'scheduled', away_team: { id: 'rival-5', name: 'Toros', slug: 'to' } }),
]

/** Every endpoint the Resumen reads, overridable per test. */
function api(over: Record<string, { status?: number; body?: unknown }> = {}) {
  return mockApi({
    [T]: { body: { ...mockTeam, tournament_id: 'tournament-1' } },
    [`${T}/stats`]: statsBody([mockTeamStats]),
    [`${T}/players`]: list([
      { id: 'p1', name: 'Ana Ruiz', team_id: mockTeamId, position: 'Portero', jersey_number: 1, is_active: true, id_verified: true, created_at: '', updated_at: '' },
      { id: 'p2', name: 'Juan Pérez', team_id: mockTeamId, position: 'Delantero', jersey_number: 9, is_active: true, id_verified: true, created_at: '', updated_at: '' },
      { id: 'p3', name: 'Luis Gómez', team_id: mockTeamId, position: 'Defensa', jersey_number: 4, is_active: false, id_verified: true, created_at: '', updated_at: '' },
    ]),
    [`${T}/matches`]: list(matches),
    [`${T}/suspensions`]: list([]),
    'GET /tournaments/tournament-1/standings': list([
      { position: 1, team_id: 'rival-1', team_name: 'Tigres FC' },
      { position: 2, team_id: mockTeamId, team_name: 'Águilas FC' },
      { position: 3, team_id: 'rival-2', team_name: 'Pumas' },
    ]),
    'GET /tournaments/tournament-1/top-scorers': list([
      { id: 's1', player_id: 'p2', player_name: 'Juan Pérez', jersey_number: 9, team_id: mockTeamId, team_name: 'Águilas FC', goals: 5 },
      { id: 's2', player_id: 'x', player_name: 'Otro', jersey_number: 7, team_id: 'rival-1', team_name: 'Tigres FC', goals: 9 },
    ]),
    [`${T}/player-stats`]: {
      body: {
        data: [
          { player_id: 'p1', name: 'Ana Ruiz', jersey_number: 1, position: 'Portero', matches_played: 4, goals: 3, assists: 0, yellow_cards: 2, red_cards: 0, minutes_played: 300 },
          { player_id: 'p2', name: 'Juan Pérez', jersey_number: 9, position: 'Delantero', matches_played: 2, goals: 0, assists: 1, yellow_cards: 0, red_cards: 0, minutes_played: 100 },
        ],
      },
    },
    ...over,
  })
}

const render = () => renderWithProviders(<TeamOverviewPage teamId={mockTeamId} />)
const panel = async (title: string) => (await screen.findByText(title)).closest('[data-slot="card"]') as HTMLElement
const tile = (label: string) => screen.getByText(label).parentElement as HTMLElement

describe('TeamOverviewPage', () => {
  it('shows the team header with its table position, points and form', async () => {
    api()
    render()

    expect(await screen.findByRole('heading', { name: 'Águilas FC' })).toBeInTheDocument()
    expect(await screen.findByText('2º')).toBeInTheDocument()
    expect(screen.getByText('de 3')).toBeInTheDocument()
    expect(screen.getByText('23')).toBeInTheDocument()
    // oldest first; the unpublished match does not count
    expect(screen.getByRole('list', { name: 'Racha: Victoria, Derrota, Empate' })).toBeInTheDocument()
  })

  it('shows the next published match with rival, side, time and field', async () => {
    api()
    render()

    const next = await panel('Próximo Partido')
    expect(await within(next).findByText('vs Halcones')).toBeInTheDocument()
    expect(within(next).getByText(/Jornada 5 · Visitante/)).toBeInTheDocument()
    expect(within(next).getByText(/18:30/)).toBeInTheDocument()
    expect(within(next).getByText('Cancha 2')).toBeInTheDocument()
  })

  it('says when there is no match scheduled', async () => {
    api({ [`${T}/matches`]: list(matches.filter((m) => m.status === 'finished')) })
    render()

    expect(await screen.findByText('No hay partidos programados por ahora.')).toBeInTheDocument()
  })

  it('lists the latest published results, newest first, with their referee report', async () => {
    api()
    render()

    const results = await panel('Últimos Resultados')
    const items = await within(results).findAllByRole('listitem')
    expect(items.map((i) => i.querySelector('p')?.textContent)).toEqual(['vs Leones', 'vs Pumas', 'vs Tigres FC'])
    expect(items[1]).toHaveTextContent('Derrota 1 - 3')
    expect(within(results).getAllByRole('button', { name: 'Ver cédula arbitral' })).toHaveLength(3)
  })

  it('shows the key numbers of the season', async () => {
    api()
    render()

    await screen.findByText('Partidos Jugados')
    expect(tile('Partidos Jugados')).toHaveTextContent('107 G · 2 E · 1 P')
    expect(tile('Diferencia de Goles')).toHaveTextContent('+1725 a favor · 8 en contra')
    expect(tile('Vallas Invictas')).toHaveTextContent('4')
    expect(tile('Jugadores Activos')).toHaveTextContent('2de 3 registrados')
  })

  it('shows only its own scorers and the per-player figures', async () => {
    api()
    render()

    const scorers = await panel('Máximos Goleadores')
    expect(await within(scorers).findByText('Juan Pérez')).toBeInTheDocument()
    expect(within(scorers).queryByText('Otro')).not.toBeInTheDocument()
    expect(await within(scorers).findByText('1.5 goles por jugador')).toBeInTheDocument()

    const squad = await panel('Plantilla')
    expect(squad).toHaveTextContent('2 de 3 jugadores activos')
    expect(await within(squad).findByText(/jugados en total/)).toHaveTextContent("400' jugados en total · 200' por jugador")

    const discipline = await panel('Disciplina')
    expect(discipline).toHaveTextContent('Amarillas12')
    expect(discipline).toHaveTextContent('Rojas1')
    expect(await within(discipline).findByText(/sin tarjetas/)).toHaveTextContent('1 jugador sin tarjetas')
    expect(discipline).toHaveTextContent('Todos los jugadores están habilitados para jugar')
  })

  it('keeps the team figures when the per-player totals fail', async () => {
    api({ [`${T}/player-stats`]: { status: 500, body: { error: { code: 'internal', message: 'x' } } } })
    render()

    const discipline = await panel('Disciplina')
    expect(discipline).toHaveTextContent('Amarillas12')
    expect(within(discipline).queryByText(/sin tarjetas/)).not.toBeInTheDocument()
  })

  it('lists active suspensions with the matches still to serve', async () => {
    api({
      [`${T}/suspensions`]: list([
        { id: 's1', player_id: 'p2', team_id: mockTeamId, league_id: 'l', suspension_type: 'red_card', reason: 'Juego brusco', matches_to_serve: 2, matches_served: 1, status: 'active', start_date: '' },
        { id: 's2', player_id: 'p1', team_id: mockTeamId, league_id: 'l', suspension_type: 'red_card', reason: '', matches_to_serve: 1, matches_served: 1, status: 'served', start_date: '' },
      ]),
    })
    render()

    const discipline = await panel('Disciplina')
    expect(await within(discipline).findByText('1 jugador suspendido')).toBeInTheDocument()
    const item = within(discipline).getByText('Juan Pérez').closest('li') as HTMLElement
    expect(item).toHaveTextContent('1 de 2 partidos')
    expect(item).toHaveTextContent('Tarjeta roja · Juego brusco')
    expect(within(discipline).queryByText('Ana Ruiz')).not.toBeInTheDocument()
  })

  it('shows empty state when no stats available', async () => {
    api({ [`${T}/stats`]: statsBody([]) })
    render()

    expect(await screen.findByText('No hay información para mostrar')).toBeInTheDocument()
    expect(screen.queryByText('Partidos Jugados')).not.toBeInTheDocument()
  })

  it('shows the stats error and retries', async () => {
    api({ [`${T}/stats`]: { status: 500, body: { error: { code: 'internal', message: 'Error interno del servidor' } } } })
    const { user } = render()

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
    api()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('heading', { name: 'Águilas FC' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
