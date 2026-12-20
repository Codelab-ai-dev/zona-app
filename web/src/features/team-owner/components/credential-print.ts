import { credentialsDocument, initialsOf } from '@/lib/credential-card'

import type { Player } from '../types'

export function getPlayerInitials(name: string): string {
  return initialsOf(name)
}

/** Standalone printable credential document. `qrSvg` is the serialized QR <svg>. */
export function buildCredentialPrintHtml(opts: {
  player: Player
  teamName: string
  teamLogo?: string
  qrSvg: string
  /** Staff credentials have no jersey number. */
  showJersey?: boolean
}): string {
  const { player, teamName, teamLogo, qrSvg, showJersey = true } = opts
  return credentialsDocument(`Credencial - ${player.name}`, [
    {
      id: player.id,
      name: player.name,
      position: player.position,
      jerseyNumber: showJersey ? player.jersey_number : undefined,
      photo: player.photo,
      teamName,
      teamLogo,
      qrSvg,
      badge: showJersey ? undefined : 'CUERPO TÉCNICO',
    },
  ])
}
