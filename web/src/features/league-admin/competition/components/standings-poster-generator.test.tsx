import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@/test/render'

import { standing } from '../test-fixtures'
import { StandingsPosterGenerator } from './standings-poster-generator'

const html2canvasMock = vi.hoisted(() => vi.fn())
vi.mock('html2canvas-pro', () => ({ default: html2canvasMock }))

describe('StandingsPosterGenerator download', () => {
  it('captures the poster itself (not an empty copy) alone on the cloned page', async () => {
    html2canvasMock.mockResolvedValue({ toDataURL: () => 'data:image/png;base64,AAAA' })
    const { user } = renderWithProviders(
      <StandingsPosterGenerator open onOpenChange={() => {}} standings={[standing()]} tournamentName="Apertura" leagueName="Liga" />,
    )

    await user.click(screen.getByRole('button', { name: /descargar png/i }))
    await waitFor(() => expect(html2canvasMock).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('Imagen descargada exitosamente')).toBeInTheDocument()

    const [target, opts] = html2canvasMock.mock.calls[0]! as [HTMLElement, { width: number; onclone: (doc: Document, el: HTMLElement) => void }]
    // The rendered poster in the dialog, with its content.
    expect(target.isConnected).toBe(true)
    expect(target).toHaveTextContent('Tigres')
    expect(opts.width).toBe(900)

    const doc = document.implementation.createHTMLDocument('clone')
    const wrapper = doc.createElement('div')
    wrapper.style.zoom = '0.58'
    const clone = doc.createElement('div')
    wrapper.appendChild(clone)
    doc.body.append(doc.createElement('main'), wrapper)

    opts.onclone(doc, clone)

    expect(Array.from(doc.body.children)).toEqual([clone])
  })
})
