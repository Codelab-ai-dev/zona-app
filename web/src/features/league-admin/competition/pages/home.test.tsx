import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { mockApi, renderWithProviders } from '@/test/render'

import { apiError, list, mineOne, standing, tournament } from '../test-fixtures'
import { HomePage } from './home'

const team = (over: Record<string, unknown> = {}) => ({
  id: 'team-1',
  name: 'Tigres',
  slug: 'tigres',
  league_id: 'league-1',
  owner_id: 'o',
  is_active: true,
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
  ...over,
})

const match = {
  id: 'm1',
  tournament_id: 'tour-1',
  home_team_id: 'team-1',
  away_team_id: 'team-2',
  home_score: 0,
  away_score: 0,
  match_date: '2026-03-10T00:00:00Z',
  status: 'scheduled',
  phase: 'regular',
  is_published: true,
  created_at: '',
  updated_at: '',
  home_team_name: 'Tigres',
  away_team_name: 'Leones',
}

describe('Home (liga-admin)', () => {
  it('shows the active tournament, recent teams, upcoming matches and the top standings', async () => {
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': list([tournament()]),
      'GET /teams': list([team(), team({ id: 'team-2', name: 'Leones', is_active: false })]),
      'GET /tournaments/tour-1/matches': list([match], 14),
      'GET /tournaments/tour-1/matches/upcoming': list([match]),
      'GET /leagues/league-1/players/verification/summary': { body: { total: 37, pending: 0, verified: 0, no_document: 0 } },
      'GET /tournaments/tour-1/standings': list([standing(), standing({ team_id: 't2', team_name: 'Panteras', position: 2, points: 9 })]),
      'GET /tournaments/tour-1/player-registration-requests': list([]),
    })
    renderWithProviders(<HomePage />)

    expect(await screen.findByText('Torneo Activo')).toBeInTheDocument()
    expect(screen.getAllByText('Apertura 2026').length).toBeGreaterThan(0)
    expect(screen.getByText('Abiertas')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getByText('Jugadores')).toBeInTheDocument()
    expect(screen.getByText('37')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
    expect(await screen.findByText('Tigres vs Leones')).toBeInTheDocument()
    expect(await screen.findByText('Panteras')).toBeInTheDocument()
    expect(screen.getByText('12 pts')).toBeInTheDocument()
  })

  it('shows the active tournament progress and what needs a look', async () => {
    const finished = { ...match, id: 'm0', status: 'finished', match_date: '2026-02-08T00:00:00Z' }
    const overdue = { ...match, id: 'm2', status: 'scheduled', match_date: '2026-02-15T00:00:00Z' }
    const request = (id: string, status: string) => ({ id, team_id: 'team-1', tournament_id: 'tour-1', player_name: 'Ana', player_position: 'Delantero', jersey_number: 9, reason: '', status, requested_by: 'o', created_at: '', updated_at: '' })
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': list([tournament()]),
      'GET /teams': list([team()]),
      'GET /tournaments/tour-1/matches': list([finished, overdue, { ...match, id: 'm3', status: 'cancelled' }]),
      'GET /tournaments/tour-1/matches/upcoming': list([{ ...match, match_time: '18:30:00', round: 3, field_number: 2 }]),
      'GET /leagues/league-1/players/verification/summary': { body: { total: 37, pending: 4, verified: 30, no_document: 3 } },
      'GET /tournaments/tour-1/standings': list([]),
      'GET /tournaments/tour-1/player-registration-requests': list([request('r1', 'pending'), request('r2', 'approved'), request('r3', 'pending')]),
    })
    renderWithProviders(<HomePage />)

    const pending = await screen.findByRole('region', { name: 'Pendientes' })
    expect(await within(pending).findByText('2 solicitudes de jugadores pendientes de revisar.')).toBeInTheDocument()
    expect(within(pending).getByText('4 jugadores pendientes de verificar.')).toBeInTheDocument()
    expect(within(pending).getByText('1 partido con fecha pasada sigue sin resultado.')).toBeInTheDocument()
    expect(within(pending).getByRole('link', { name: 'Capturar resultados' })).toHaveAttribute('href', '/liga-admin/resultados')
    expect(within(pending).getByRole('link', { name: 'Revisar solicitudes' })).toHaveAttribute('href', '/liga-admin/solicitudes')
    expect(screen.getByText('4 por verificar')).toBeInTheDocument()
    // Cancelled matches don't count toward the progress.
    expect(screen.getByText('de 2 partidos jugados')).toBeInTheDocument()
    expect(screen.getByText('50% completado')).toBeInTheDocument()
    expect(screen.getByText('Jornada 3 · 18:30 · Cancha 2')).toBeInTheDocument()
  })

  it('says all is in order when nothing is pending', async () => {
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': list([tournament()]),
      'GET /teams': list([team()]),
      'GET /tournaments/tour-1/matches': list([{ ...match, match_date: '2999-01-01T00:00:00Z' }]),
      'GET /tournaments/tour-1/matches/upcoming': list([match]),
      'GET /leagues/league-1/players/verification/summary': { body: { total: 10, pending: 0 } },
      'GET /tournaments/tour-1/standings': list([]),
      'GET /tournaments/tour-1/player-registration-requests': list([]),
    })
    renderWithProviders(<HomePage />)

    expect(await screen.findByText(/Todo en orden/)).toBeInTheDocument()
  })

  it('offers to create a tournament when none is active', async () => {
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': list([tournament({ is_active: false })]),
      'GET /tournaments/tour-1/matches': list([]),
      'GET /teams': list([]),
      'GET /leagues/league-1/players/verification/summary': { body: { total: 0 } },
    })
    renderWithProviders(<HomePage />)

    expect(await screen.findByText('No hay un torneo activo')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a Torneos' })).toHaveAttribute('href', '/liga-admin/torneos')
  })

  it('shows empty messages when the league has no teams or matches yet', async () => {
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': list([]),
      'GET /teams': list([]),
      'GET /leagues/league-1/players/verification/summary': { body: { total: 0 } },
    })
    renderWithProviders(<HomePage />)

    expect(await screen.findByText('No hay equipos registrados')).toBeInTheDocument()
    expect(screen.getByText('No hay partidos programados')).toBeInTheDocument()
  })

  it('shows the API error when the tournaments fail', async () => {
    mockApi({
      ...mineOne,
      'GET /leagues/league-1/tournaments': apiError(500, 'internal', 'Falla en torneos'),
      'GET /teams': list([]),
    })
    renderWithProviders(<HomePage />)

    expect(await screen.findByText('Falla en torneos')).toBeInTheDocument()
  })
})
