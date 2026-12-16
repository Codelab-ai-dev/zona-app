import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { mockApi, renderWithProviders } from '@/test/render'

import { UsersManagement } from './components/users-management'
import { emptyPage, errorBody, inactiveLeague, juan, league, maria, pageOf } from './test-fixtures'

const leagues = { 'GET /leagues/admin': { body: pageOf([league, inactiveLeague]) } }

describe('UsersManagement list', () => {
  it('renders every user with email, role, phone and status', async () => {
    mockApi({ 'GET /users': { body: pageOf([juan, maria]) }, ...leagues })
    renderWithProviders(<UsersManagement />)

    expect(await screen.findByText('Juan Pérez')).toBeInTheDocument()
    expect(await screen.findByText('Liga Premier')).toBeInTheDocument()
    expect(screen.getByText('Liga Ascenso')).toBeInTheDocument()
    expect(screen.getByText('María García')).toBeInTheDocument()
    expect(screen.getByText('juan@example.com')).toBeInTheDocument()
    expect(screen.getByText('Admin de liga')).toBeInTheDocument()
    expect(screen.getByText('Dueño de equipo')).toBeInTheDocument()
    expect(screen.getByText('+52 555 1234567')).toBeInTheDocument()
    expect(screen.getAllByText('Activo')).toHaveLength(2)
  })

  it('offers deactivation only for active users', async () => {
    mockApi({ 'GET /users': { body: pageOf([juan, { ...maria, is_active: false }]) }, ...leagues })
    renderWithProviders(<UsersManagement />)

    await screen.findByText('Juan Pérez')
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Desactivar usuario' })).toHaveLength(1)
  })

  it('renders the empty state when there are no users', async () => {
    mockApi({ 'GET /users': { body: emptyPage }, ...leagues })
    renderWithProviders(<UsersManagement />)

    expect(await screen.findByText('No hay información para mostrar')).toBeInTheDocument()
  })

  it('renders the API error with a retry button', async () => {
    mockApi({ 'GET /users': { status: 500, body: errorBody('internal', 'Error del servidor') }, ...leagues })
    renderWithProviders(<UsersManagement />)

    expect(await screen.findByText('Error del servidor')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('searches by name or email, ignoring accents', async () => {
    mockApi({ 'GET /users': { body: pageOf([juan, maria]) }, ...leagues })
    const { user } = renderWithProviders(<UsersManagement />)
    await screen.findByText('Juan Pérez')

    await user.type(screen.getByRole('searchbox', { name: 'Buscar usuario' }), 'garcia')
    expect(screen.getByText('María García')).toBeInTheDocument()
    expect(screen.queryByText('Juan Pérez')).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar usuario' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar usuario' }), 'nadie')
    expect(screen.getByText('Ningún usuario coincide con la búsqueda')).toBeInTheDocument()
  })

  it('filters by role and by inactive accounts', async () => {
    mockApi({ 'GET /users': { body: pageOf([juan, { ...maria, is_active: false }]) }, ...leagues })
    const { user } = renderWithProviders(<UsersManagement />)
    await screen.findByText('Juan Pérez')

    const filters = screen.getByRole('group', { name: 'Filtrar por rol' })
    await user.click(within(filters).getByRole('button', { name: 'Admins de liga (1)' }))
    expect(screen.getByText('Juan Pérez')).toBeInTheDocument()
    expect(screen.queryByText('María García')).not.toBeInTheDocument()

    await user.click(within(filters).getByRole('button', { name: 'Inactivos (1)' }))
    expect(screen.getByText('María García')).toBeInTheDocument()
    expect(screen.queryByText('Juan Pérez')).not.toBeInTheDocument()
  })
})
