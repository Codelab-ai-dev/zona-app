import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { Sponsor } from '@/features/sponsors/sponsor'
import { mockApi, renderWithProviders, requestsTo } from '@/test/render'

import { apiError, league, list, mineOne, tournament } from '../test-fixtures'
import { SponsorsPageComponent } from './sponsors'

const manage = 'GET /leagues/league-1/sponsors/manage'

const sponsor = (over: Partial<Sponsor> = {}): Sponsor => ({
  id: 'sp-1',
  league_id: 'league-1',
  tournament_id: null,
  name: 'Deportes El Campeón',
  logo_url: null,
  link_url: 'https://campeon.mx',
  description: null,
  tier: 'oro',
  starts_on: null,
  ends_on: null,
  sort_order: 0,
  is_active: true,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...over,
})

const base = {
  ...mineOne,
  'GET /leagues/league-1': { body: league() },
  'GET /leagues/league-1/tournaments': list([tournament()]),
}

const listing = (data: Sponsor[], limit = 5) => ({ body: { data, limit, used: data.length } })

describe('Sponsors page', () => {
  it('lists the sponsors with tier, scope, status and the plan counter', async () => {
    mockApi({
      ...base,
      [manage]: listing([
        sponsor(),
        sponsor({ id: 'sp-2', name: 'Farmacia Sur', tier: 'plata', is_active: false, tournament_id: 'tour-1' }),
      ]),
    })
    renderWithProviders(<SponsorsPageComponent />)

    const first = (await screen.findByText('Deportes El Campeón')).closest('li') as HTMLElement
    expect(within(first).getByText('Oro')).toBeInTheDocument()
    expect(within(first).getByText('Visible')).toBeInTheDocument()
    expect(within(first).getByText(/Toda la liga/)).toBeInTheDocument()
    const second = screen.getByText('Farmacia Sur').closest('li') as HTMLElement
    expect(within(second).getByText('Pausado')).toBeInTheDocument()
    expect(await within(second).findByText(/Solo en Apertura 2026/)).toBeInTheDocument()
    expect(screen.getByText('2 de 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /nuevo patrocinador/i })).toBeEnabled()
  })

  it('blocks new sponsors at the plan limit and suggests the full plan on Web', async () => {
    mockApi({ ...base, [manage]: listing([sponsor(), sponsor({ id: 'sp-2' }), sponsor({ id: 'sp-3' })], 3) })
    renderWithProviders(<SponsorsPageComponent />)

    expect(await screen.findByText('3 de 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /nuevo patrocinador/i })).toBeDisabled()
    expect(screen.getByText(/cambia a Zona-G Completo para tener hasta 5/)).toBeInTheDocument()
  })

  it('shows the empty state and the API error', async () => {
    mockApi({ ...base, [manage]: listing([]) })
    const { unmount } = renderWithProviders(<SponsorsPageComponent />)
    expect(await screen.findByText('Aún no tienes patrocinadores')).toBeInTheDocument()
    unmount()

    mockApi({ ...base, [manage]: apiError(500, 'internal', 'Falla de patrocinadores') })
    renderWithProviders(<SponsorsPageComponent />)
    expect(await screen.findByText('Falla de patrocinadores')).toBeInTheDocument()
  })

  it('creates a sponsor in the selected league with every field', async () => {
    const fetchMock = mockApi({
      ...base,
      [manage]: listing([sponsor()]),
      'POST /leagues/league-1/sponsors': { status: 201, body: sponsor({ id: 'sp-9' }) },
    })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    await screen.findByText(/ de 5$/)
    await user.click(screen.getByRole('button', { name: /nuevo patrocinador/i }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Nombre'), '  Tacos Don Pepe ')
    await user.type(within(dialog).getByLabelText('Enlace (opcional)'), 'https://wa.me/525512345678')
    await user.click(within(dialog).getByRole('button', { name: 'Agregar patrocinador' }))

    expect(await screen.findByText('Patrocinador agregado')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'POST /leagues/league-1/sponsors')).toEqual([
      {
        name: 'TACOS DON PEPE',
        logo_url: '',
        link_url: 'https://wa.me/525512345678',
        description: '',
        tier: 'oro',
        tournament_id: null,
        starts_on: null,
        ends_on: null,
        sort_order: 1,
        is_active: true,
      },
    ])
  })

  it('validates name and link before calling the API', async () => {
    const fetchMock = mockApi({ ...base, [manage]: listing([]) })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    await screen.findByText(/ de 5$/)
    await user.click(screen.getByRole('button', { name: /nuevo patrocinador/i }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Enlace (opcional)'), 'http://inseguro.mx')
    await user.click(within(dialog).getByRole('button', { name: 'Agregar patrocinador' }))

    expect(within(dialog).getByText('El nombre es obligatorio')).toBeInTheDocument()
    expect(within(dialog).getByText('Usa un enlace que empiece con https://')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(requestsTo(fetchMock, 'POST /leagues/league-1/sponsors')).toEqual([])
  })

  it('keeps the typed values and shows the API field error', async () => {
    mockApi({
      ...base,
      [manage]: listing([]),
      'POST /leagues/league-1/sponsors': apiError(400, 'validation_failed', 'Datos inválidos', { tournament_id: 'El torneo no pertenece a esta liga' }),
    })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    await screen.findByText(/ de 5$/)
    await user.click(screen.getByRole('button', { name: /nuevo patrocinador/i }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Nombre'), 'Tienda')
    await user.click(within(dialog).getByRole('button', { name: 'Agregar patrocinador' }))

    expect(await within(dialog).findByText('El torneo no pertenece a esta liga')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('TIENDA')
  })

  it('pauses a sponsor with a full PUT', async () => {
    const fetchMock = mockApi({ ...base, [manage]: listing([sponsor()]), 'PUT /sponsors/sp-1': { body: sponsor({ is_active: false }) } })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    await user.click(await screen.findByRole('button', { name: 'Pausar a Deportes El Campeón' }))

    expect(await screen.findByText('Deportes El Campeón ya no se muestra')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'PUT /sponsors/sp-1')).toEqual([expect.objectContaining({ is_active: false, name: 'Deportes El Campeón', tier: 'oro' })])
  })

  it('moves a sponsor up inside its tier and renumbers it', async () => {
    const fetchMock = mockApi({
      ...base,
      [manage]: listing([sponsor({ id: 'a', name: 'A', sort_order: 0 }), sponsor({ id: 'b', name: 'B', sort_order: 1 }), sponsor({ id: 'c', name: 'C', tier: 'plata' })]),
      'PUT /sponsors/a': { body: sponsor({ id: 'a' }) },
      'PUT /sponsors/b': { body: sponsor({ id: 'b' }) },
    })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    expect(await screen.findByRole('button', { name: 'Subir a A' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bajar a C' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Subir a B' }))

    expect(await screen.findByText('Orden actualizado')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'PUT /sponsors/b')).toEqual([expect.objectContaining({ sort_order: 0 })])
    expect(requestsTo(fetchMock, 'PUT /sponsors/a')).toEqual([expect.objectContaining({ sort_order: 1 })])
  })

  it('asks for confirmation before deleting', async () => {
    const fetchMock = mockApi({ ...base, [manage]: listing([sponsor()]), 'DELETE /sponsors/sp-1': { status: 204 } })
    const { user } = renderWithProviders(<SponsorsPageComponent />)

    await user.click(await screen.findByRole('button', { name: 'Eliminar a Deportes El Campeón' }))
    expect(requestsTo(fetchMock, 'DELETE /sponsors/sp-1')).toEqual([])
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: /eliminar/i }))

    expect(await screen.findByText('Patrocinador eliminado')).toBeInTheDocument()
    expect(requestsTo(fetchMock, 'DELETE /sponsors/sp-1')).toHaveLength(1)
  })
})
