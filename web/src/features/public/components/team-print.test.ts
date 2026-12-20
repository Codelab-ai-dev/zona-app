import { describe, expect, it } from 'vitest'

import type { Player, Team } from '../types'
import { buildCredentialsHtml } from './team-print'

const team = { id: 't1', name: 'Águilas FC', slug: 'equipo-1', league_id: 'l1', owner_id: 'o1', logo: 'https://cdn.example/crest.png' } as Team
const players: Player[] = [
  { id: '11111111-aaaa-bbbb-cccc-0000000000a1', name: 'Luis <García>', team_id: 't1', position: 'Portero', jersey_number: 1, is_active: true },
  { id: '22222222-aaaa-bbbb-cccc-0000000000b2', name: 'Iván Torres', team_id: 't1', position: 'Delantero', jersey_number: 8, photo: 'javascript:alert(1)', is_active: true },
]

describe('buildCredentialsHtml', () => {
  it('prints one Zona Gol card per player with the crest, number, QR and short id', () => {
    const html = buildCredentialsHtml({ team, players, qrSvgs: ['<svg id="qr1"></svg>', '<svg id="qr2"></svg>'] })

    expect(html).toContain('<title>Credenciales - Águilas FC</title>')
    expect(html.match(/class="credential"/g)).toHaveLength(2)
    expect(html).toContain('src="https://cdn.example/crest.png"')
    expect(html).toContain('/brand/zona-gol-simbolo.svg')
    expect(html).toContain('<svg id="qr2"></svg>')
    expect(html).toContain('ID: 000000A1')
    expect(html).toContain('<span class="jersey-number display">8</span>')
  })

  it('escapes names and drops unsafe image URLs', () => {
    const html = buildCredentialsHtml({ team, players, qrSvgs: ['', ''] })

    expect(html).toContain('Luis &lt;García&gt;')
    expect(html).not.toContain('<García>')
    expect(html).not.toContain('javascript:')
    // no crossorigin: a print window does not need CORS and it broke the crest without it
    expect(html).not.toContain('crossorigin')
  })
})
