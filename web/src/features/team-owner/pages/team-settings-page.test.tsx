import { screen, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

import { mockApi, renderWithProviders } from '@/test/render'

import { listBody, myTeam } from '../test-fixtures'
import { TeamSettingsPage } from './team-settings-page'

const signOut = vi.fn()
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    profile: { id: 'u1', name: 'Rosa Díaz', email: 'rosa@equipo.mx', role: 'team_owner', is_active: true, created_at: '2024-03-05T00:00:00Z' },
    signOut,
  }),
}))

describe('TeamSettingsPage', () => {
  it('shows the account with its teams', async () => {
    mockApi({ 'GET /my-teams': listBody([myTeam('team-a', 'Águilas FC'), myTeam('team-b', 'Tigres FC')]) })
    renderWithProviders(<TeamSettingsPage />)

    const account = screen.getByRole('region', { name: 'Mi cuenta' })
    expect(within(account).getByText('Rosa Díaz')).toBeInTheDocument()
    expect(within(account).getByText('rosa@equipo.mx')).toBeInTheDocument()
    expect(within(account).getByText('Dueño de equipo')).toBeInTheDocument()
    expect(within(account).getByText('5 de marzo de 2024')).toBeInTheDocument()
    expect(await within(account).findByText('Equipos que administras')).toBeInTheDocument()
    expect(within(account).getByText('Tigres FC')).toBeInTheDocument()
  })

  it('opens the password dialog from the security section', async () => {
    mockApi({ 'GET /my-teams': listBody([]) })
    const { user } = renderWithProviders(<TeamSettingsPage />)

    const security = screen.getByRole('region', { name: 'Seguridad' })
    expect(within(security).getByRole('list', { name: 'Consejos de seguridad' }).children).toHaveLength(4)
    await user.click(within(security).getByRole('button', { name: 'Cambiar Contraseña' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('explains the idle timeout and signs out on request', async () => {
    mockApi({ 'GET /my-teams': listBody([]) })
    const { user } = renderWithProviders(<TeamSettingsPage />)

    const session = screen.getByRole('region', { name: 'Sesión' })
    expect(session).toHaveTextContent('tras 20 minutos sin actividad')
    await user.click(within(session).getByRole('button', { name: 'Cerrar Sesión' }))

    expect(signOut).toHaveBeenCalledOnce()
  })
})
