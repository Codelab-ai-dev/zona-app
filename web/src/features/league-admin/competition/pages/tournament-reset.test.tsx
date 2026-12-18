import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { mockApi, renderWithProviders, requestsTo } from '@/test/render'

import { apiError, list, mineOne, tournament } from '../test-fixtures'
import { TournamentsPage } from './tournaments'

const routes = { ...mineOne, 'GET /leagues/league-1/tournaments': list([tournament({ start_date: '2026-02-01T00:00:00Z' })]) }
const resetResult = { body: { matches_deleted: 45, manual_stats_deleted: 2, suspensions_deleted: 3 } }

describe('Reset tournament', () => {
  it('opens the tournament form prefilled, saying what is deleted and kept', async () => {
    mockApi(routes)
    const { user } = renderWithProviders(<TournamentsPage />)

    await user.click(await screen.findByRole('button', { name: 'Reiniciar torneo Apertura 2026' }))
    expect(screen.getByRole('heading', { name: 'Reiniciar Torneo' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre del Torneo')).toHaveValue('Apertura 2026')
    expect(screen.getByLabelText('Fecha de Inicio')).toHaveValue('2026-02-01')
    expect(screen.getByText('Partidos, resultados y calendario')).toBeInTheDocument()
    expect(screen.getByText('Equipos inscritos y sus grupos')).toBeInTheDocument()
    // Nothing happens until the admin confirms they understand.
    expect(screen.getByRole('button', { name: 'Reiniciar Torneo' })).toBeDisabled()
  })

  it('saves the new settings, then resets the stats, and reports it', async () => {
    const fetchMock = mockApi({
      ...routes,
      'PATCH /tournaments/tour-1': { body: tournament({ name: 'APERTURA 2027' }) },
      'POST /tournaments/tour-1/reset': resetResult,
    })
    const { user } = renderWithProviders(<TournamentsPage />)

    await user.click(await screen.findByRole('button', { name: 'Reiniciar torneo Apertura 2026' }))
    const name = screen.getByLabelText('Nombre del Torneo')
    await user.clear(name)
    await user.type(name, 'Apertura 2027')
    await user.clear(screen.getByLabelText('Fecha de Inicio'))
    await user.type(screen.getByLabelText('Fecha de Inicio'), '2027-01-17')
    await user.click(screen.getByLabelText(/Entiendo que se borrarán/))
    await user.click(screen.getByRole('button', { name: 'Reiniciar Torneo' }))

    expect(await screen.findByText('Torneo "APERTURA 2027" reiniciado: 45 partidos eliminados, estadísticas en cero')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'PATCH /tournaments/tour-1')).toEqual([expect.objectContaining({ name: 'APERTURA 2027', start_date: '2027-01-17' })])
    expect(requestsTo(fetchMock, 'POST /tournaments/tour-1/reset')).toHaveLength(1)
    const methods = fetchMock.mock.calls.map(([, init]) => init?.method ?? 'GET')
    expect(methods.indexOf('PATCH')).toBeLessThan(methods.indexOf('POST'))
    expect(screen.queryByRole('heading', { name: 'Reiniciar Torneo' })).not.toBeInTheDocument()
  })

  it('deletes nothing when the new settings are invalid', async () => {
    const fetchMock = mockApi({
      ...routes,
      'PATCH /tournaments/tour-1': apiError(422, 'validation_failed', 'Datos inválidos', { end_date: 'debe ser posterior al inicio' }),
      'POST /tournaments/tour-1/reset': resetResult,
    })
    const { user } = renderWithProviders(<TournamentsPage />)

    await user.click(await screen.findByRole('button', { name: 'Reiniciar torneo Apertura 2026' }))
    await user.click(screen.getByLabelText(/Entiendo que se borrarán/))
    await user.click(screen.getByRole('button', { name: 'Reiniciar Torneo' }))

    expect(await screen.findByText('debe ser posterior al inicio')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'POST /tournaments/tour-1/reset')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Reiniciar Torneo' })).toBeInTheDocument()
  })

  it('keeps the form open and shows the API error when the reset is refused', async () => {
    mockApi({
      ...routes,
      'PATCH /tournaments/tour-1': { body: tournament() },
      'POST /tournaments/tour-1/reset': apiError(403, 'forbidden', 'No tienes permiso para esta liga'),
    })
    const { user } = renderWithProviders(<TournamentsPage />)

    await user.click(await screen.findByRole('button', { name: 'Reiniciar torneo Apertura 2026' }))
    await user.click(screen.getByLabelText(/Entiendo que se borrarán/))
    await user.click(screen.getByRole('button', { name: 'Reiniciar Torneo' }))

    expect((await screen.findAllByText('No tienes permiso para esta liga')).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Reiniciar Torneo' })).toBeInTheDocument()
  })
})
