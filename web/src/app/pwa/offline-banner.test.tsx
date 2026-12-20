import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createQueryClient } from '@/lib/query'

import { OfflineBanner } from './offline-banner'

function setOnline(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'))
  })
}

afterEach(() => vi.restoreAllMocks())

describe('OfflineBanner', () => {
  it('appears when the connection drops and goes away when it returns', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    render(<OfflineBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    setOnline(false)
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión. Estás viendo la última información guardada')

    setOnline(true)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('query client offline mode', () => {
  it('still runs queries offline so the service worker can answer from its cache', () => {
    expect(createQueryClient().getDefaultOptions().queries?.networkMode).toBe('offlineFirst')
  })
})

describe('query client retries', () => {
  it('does not retry while offline, so a page shows its error instead of loading forever', () => {
    const retry = createQueryClient().getDefaultOptions().queries?.retry as (n: number, e: Error) => boolean
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    expect(retry(0, new Error('network'))).toBe(true)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(retry(0, new Error('network'))).toBe(false)
  })
})
