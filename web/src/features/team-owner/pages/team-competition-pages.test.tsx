import { screen, within } from '@testing-library/react'
import { describe, it, expect } from 'vitest'

import { mockApi, renderWithProviders, requestsTo } from '@/test/render'

import type { Match, PlayerStats, Standings } from '../types'
import { TEAM_ID, TOURNAMENT_ID, listBody, serverError, team, teamStats } from '../test-fixtures'
import { TeamCalendarPage } from './team-calendar-page'
import { TeamRecordPage } from './team-record-page'
import { TeamScorersPage } from './team-scorers-page'
import { TeamStandingsPage } from './team-standings-page'

const TEAM = `GET /teams/${TEAM_ID}`
const STANDINGS = `GET /tournaments/${TOURNAMENT_ID}/standings`
const SCORERS = `GET /tournaments/${TOURNAMENT_ID}/top-scorers`
const MATCHES = `GET /teams/${TEAM_ID}/matches`
const STATS = `GET /teams/${TEAM_ID}/stats`

const standing: Standings = {
  position: 1,
  team_id: TEAM_ID,
  team_name: 'Águilas FC',
  matches_played: 10,
  matches_won: 7,
  matches_drawn: 2,
  matches_lost: 1,
  goals_for: 25,
  goals_against: 8,
  goal_difference: 17,
  points: 23,
  points_adjustment: 0,
}

const scorer = (over: Partial<PlayerStats>): PlayerStats => ({
  id: 'ps-1',
  player_id: 'p-1',
  player_name: 'Juan Pérez',
  jersey_number: 10,
  team_id: TEAM_ID,
  team_name: 'Águilas FC',
  matches_played: 9,
  goals: 12,
  assists: 4,
  yellow_cards: 1,
  red_cards: 0,
  minutes_played: 800,
  ...over,
})

const match: Match = {
  id: 'm-1',
  tournament_id: TOURNAMENT_ID,
  home_team_id: TEAM_ID,
  away_team_id: 'team-2',
  home_score: 3,
  away_score: 1,
  match_date: '2024-01-15T12:00:00Z',
  match_time: '18:00',
  status: 'finished',
  phase: 'regular',
  is_published: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  home_team: { id: TEAM_ID, name: 'Águilas FC', slug: 'aguilas-fc' },
  away_team: { id: 'team-2', name: 'Tigres FC', slug: 'tigres-fc' },
}

describe('TeamStandingsPage', () => {
  it('requests the standings of the tournament the team belongs to and renders the table', async () => {
    const fetchMock = mockApi({ [TEAM]: { body: team }, [STANDINGS]: listBody([standing]) })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    const row = (await screen.findByRole('cell', { name: /Águilas FC/ })).closest('tr') as HTMLElement
    const cells = within(row).getAllByRole('cell').map((c) => c.textContent)
    expect(cells[1]).toContain('Águilas FC')
    expect([cells[0], ...cells.slice(2)]).toEqual(['1', '10', '7', '2', '1', '25', '8', '+17', '23'])
    expect(row).toHaveAttribute('aria-current', 'true')
    expect(requestsTo(fetchMock, STANDINGS)).toHaveLength(1)
  })

  it('says how far the team is from the leader and the team above, with league adjustments marked', async () => {
    const row = (over: Partial<Standings>): Standings => ({ ...standing, ...over })
    mockApi({
      [TEAM]: { body: team },
      [`GET /tournaments/${TOURNAMENT_ID}`]: { body: { id: TOURNAMENT_ID, name: 'Apertura 2024' } },
      [STANDINGS]: listBody([
        row({ team_id: 'a', team_name: 'Tigres FC', points: 30 }),
        row({ team_id: 'b', team_name: 'Pumas', points: 26, points_adjustment: -3, adjustment_reason: 'Alineación indebida' }),
        row({ points: 25 }),
      ]),
    })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByText('A 1 punto del 2º · a 5 puntos del líder')).toBeInTheDocument()
    expect(await screen.findByText(/Apertura 2024 · 3 equipos/)).toBeInTheDocument()
    expect(screen.getByTitle('Alineación indebida')).toHaveTextContent('-3')
    expect(screen.getByText(/El número junto a los puntos es un ajuste de la liga/)).toBeInTheDocument()
  })

  it('tells the leader its margin over the second', async () => {
    mockApi({
      [TEAM]: { body: team },
      [STANDINGS]: listBody([standing, { ...standing, team_id: 'b', team_name: 'Pumas', points: 20 }]),
    })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Líder por 3 puntos')).toBeInTheDocument()
  })

  it('shows an empty state when the team has no tournament (instead of loading forever)', async () => {
    mockApi({ [TEAM]: { body: { ...team, tournament_id: undefined } } })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Sin torneo')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows an empty state when the tournament has no standings', async () => {
    mockApi({ [TEAM]: { body: team }, [STANDINGS]: listBody([]) })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Sin posiciones')).toBeInTheDocument()
  })

  it('shows the error of the standings request and retries it', async () => {
    mockApi({ [TEAM]: { body: team }, [STANDINGS]: serverError })
    const { user } = renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
    mockApi({ [TEAM]: { body: team }, [STANDINGS]: listBody([standing]) })
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('cell', { name: /Águilas FC/ })).toBeInTheDocument()
  })

  it('shows the error when the team itself cannot be loaded', async () => {
    mockApi({ [TEAM]: serverError })
    renderWithProviders(<TeamStandingsPage teamId={TEAM_ID} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
  })
})

describe('TeamScorersPage', () => {
  it('lists tournament scorers and highlights this team scorers', async () => {
    mockApi({
      [TEAM]: { body: team },
      [SCORERS]: listBody([
        scorer({ player_id: 'p-9', player_name: 'Rival Uno', team_id: 'team-2', team_name: 'Tigres FC', goals: 15 }),
        scorer({}),
      ]),
    })
    renderWithProviders(<TeamScorersPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Rival Uno')).toBeInTheDocument()
    const own = screen.getByText('Máximos Goleadores').closest('[data-slot="card"]') as HTMLElement
    expect(within(own).getByText('Juan Pérez')).toBeInTheDocument()
    expect(within(own).queryByText('Rival Uno')).not.toBeInTheDocument()
  })

  it('shows an empty state without a tournament', async () => {
    mockApi({ [TEAM]: { body: { ...team, tournament_id: undefined } } })
    renderWithProviders(<TeamScorersPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Sin torneo')).toBeInTheDocument()
  })

  it('shows an empty state when nobody has scored', async () => {
    mockApi({ [TEAM]: { body: team }, [SCORERS]: listBody([]) })
    renderWithProviders(<TeamScorersPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Sin goleadores')).toBeInTheDocument()
  })

  it('shows the API error and retries', async () => {
    mockApi({ [TEAM]: { body: team }, [SCORERS]: serverError })
    const { user } = renderWithProviders(<TeamScorersPage teamId={TEAM_ID} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
    mockApi({ [TEAM]: { body: team }, [SCORERS]: listBody([scorer({})]) })
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findAllByText('Juan Pérez')).not.toHaveLength(0)
  })
})

describe('TeamCalendarPage', () => {
  it('renders the matches of the team with score and status', async () => {
    mockApi({ [MATCHES]: listBody([match]) })
    renderWithProviders(<TeamCalendarPage teamId={TEAM_ID} />)

    expect(await screen.findByText('Águilas FC')).toBeInTheDocument()
    expect(screen.getByText('Tigres FC')).toBeInTheDocument()
    expect(screen.getByText('Tigres FC').closest('.rounded-xl')).toHaveTextContent('3-1')
    expect(screen.getByText('18:00')).toBeInTheDocument()
    expect(screen.getByText('Finalizado')).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    mockApi({ [MATCHES]: listBody([]) })
    renderWithProviders(<TeamCalendarPage teamId={TEAM_ID} />)

    expect(await screen.findByText('No hay partidos programados todavía')).toBeInTheDocument()
  })

  it('shows the API error and retries', async () => {
    mockApi({ [MATCHES]: serverError })
    const { user } = renderWithProviders(<TeamCalendarPage teamId={TEAM_ID} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
    mockApi({ [MATCHES]: listBody([match]) })
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Tigres FC')).toBeInTheDocument()
  })
})

describe('TeamRecordPage', () => {
  /** The record page also loads the matches (and the team, to name rivals) for its charts. */
  const recordApi = (stats: unknown, matches: Match[] = [match]) => ({
    [STATS]: stats as { body: unknown },
    [MATCHES]: listBody(matches),
    [TEAM]: { body: { ...team, tournament_id: undefined } },
  })
  const tile = async (label: string) => (await screen.findByText(label)).parentElement?.children[1]?.textContent

  it('shows the season totals as tiles and charts', async () => {
    mockApi(recordApi(listBody([teamStats])))
    renderWithProviders(<TeamRecordPage teamId={TEAM_ID} />)

    expect(await tile('Puntos')).toBe('23')
    expect(await tile('Jugados')).toBe('10')
    expect(await tile('% de Victorias')).toBe('70%')
    expect(await tile('Diferencia de Goles')).toBe('+17')
    expect(await tile('Tarjetas Amarillas')).toBe('12')
    expect(screen.getByRole('img', { name: 'Ganados: 7, Empatados: 2, Perdidos: 1' })).toBeInTheDocument()
    expect(screen.getByText('Promedio por partido: 2.50 a favor')).toBeInTheDocument()
    const goals = screen.getByText('A Favor').closest('div') as HTMLElement
    expect(goals).toHaveTextContent('25')
  })

  it('lists each finished match with its rival and running points in the table view', async () => {
    const second: Match = { ...match, id: 'm-2', round: 2, match_date: '2024-01-22T12:00:00Z', home_score: 0, away_score: 0 }
    const unpublished: Match = { ...match, id: 'm-3', match_date: '2024-01-29T12:00:00Z', is_published: false }
    mockApi(recordApi(listBody([teamStats]), [second, { ...match, round: 1 }, unpublished]))
    renderWithProviders(<TeamRecordPage teamId={TEAM_ID} />)

    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))
    expect(rows).toEqual([
      ['J1', 'Tigres FC', '3', '1', '3'],
      ['J2', 'Tigres FC', '0', '0', '4'],
    ])
  })

  it('explains the per-match charts before the first match', async () => {
    mockApi(recordApi(listBody([teamStats]), []))
    renderWithProviders(<TeamRecordPage teamId={TEAM_ID} />)

    expect(await screen.findByText(/aparecen cuando el equipo juegue su primer partido/)).toBeInTheDocument()
  })

  it('shows the empty state when there are no stats', async () => {
    mockApi(recordApi(listBody([])))
    renderWithProviders(<TeamRecordPage teamId={TEAM_ID} />)

    expect(await screen.findByText('No hay información para mostrar')).toBeInTheDocument()
  })

  it('shows the API error and retries', async () => {
    mockApi(recordApi(serverError))
    const { user } = renderWithProviders(<TeamRecordPage teamId={TEAM_ID} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Error interno del servidor')
    mockApi(recordApi(listBody([teamStats])))
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Jugados')).toBeInTheDocument()
  })
})
