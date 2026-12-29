import { describe, expect, it } from 'vitest'

import { sponsorLinkLabel, sponsorStatus, todayISO } from './sponsor'

describe('sponsorStatus', () => {
  const today = '2027-01-15'
  it.each([
    [{ is_active: true, starts_on: null, ends_on: null }, 'Visible'],
    [{ is_active: false, starts_on: null, ends_on: null }, 'Pausado'],
    [{ is_active: true, starts_on: '2027-01-16', ends_on: null }, 'Programado'],
    [{ is_active: true, starts_on: null, ends_on: '2027-01-14' }, 'Vencido'],
    [{ is_active: true, starts_on: '2027-01-15', ends_on: '2027-01-15' }, 'Visible'],
    [{ is_active: false, starts_on: '2027-02-01', ends_on: null }, 'Pausado'],
  ] as const)('%o -> %s', (s, want) => {
    expect(sponsorStatus(s, today)).toBe(want)
  })
})

describe('todayISO', () => {
  it('uses the local calendar day', () => {
    expect(todayISO(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05')
  })
})

describe('sponsorLinkLabel', () => {
  it('names WhatsApp links', () => {
    expect(sponsorLinkLabel({ name: 'Tienda', link_url: 'https://wa.me/525512345678' })).toBe('Escribir por WhatsApp a Tienda')
    expect(sponsorLinkLabel({ name: 'Tienda', link_url: 'https://tienda.mx' })).toBe('Visitar Tienda')
  })
})
