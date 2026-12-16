export const PLAYER_POSITIONS = [
  'Portero',
  'Defensa Central',
  'Lateral Derecho',
  'Lateral Izquierdo',
  'Mediocampista Defensivo',
  'Mediocampista Central',
  'Mediocampista Ofensivo',
  'Extremo Derecho',
  'Extremo Izquierdo',
  'Delantero',
]

/** Position groups for summaries and filters; each lists the positions it covers. */
export const POSITION_GROUPS: { label: string; plural: string; positions: string[] }[] = [
  { label: 'Portero', plural: 'Porteros', positions: ['Portero'] },
  { label: 'Defensa', plural: 'Defensas', positions: ['Defensa', 'Defensa Central', 'Lateral Derecho', 'Lateral Izquierdo'] },
  {
    label: 'Mediocampista',
    plural: 'Medios',
    positions: ['Medio', 'Mediocampista', 'Mediocampista Central', 'Mediocampista Defensivo', 'Mediocampista Ofensivo'],
  },
  { label: 'Delantero', plural: 'Delanteros', positions: ['Delantero', 'Extremo Derecho', 'Extremo Izquierdo'] },
]
