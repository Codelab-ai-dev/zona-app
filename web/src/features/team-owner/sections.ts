/**
 * Team owner sections. Each one is its own route under /mi-equipo so the
 * dashboard header shows them as tabs, the same way as the league admin.
 */
export const teamSections = [
  { key: 'overview', path: '', label: 'Resumen' },
  { key: 'standings', path: 'posiciones', label: 'Posiciones' },
  { key: 'calendar', path: 'calendario', label: 'Calendario' },
  { key: 'record', path: 'estadisticas', label: 'Estadísticas' },
  { key: 'scorers', path: 'goleadores', label: 'Goleadores' },
  { key: 'players', path: 'jugadores', label: 'Jugadores' },
  { key: 'coaching', path: 'cuerpo-tecnico', label: 'Cuerpo Técnico' },
  { key: 'team', path: 'equipo', label: 'Mi Equipo' },
  { key: 'uniforms', path: 'uniformes', label: 'Uniformes' },
  { key: 'settings', path: 'configuracion', label: 'Configuración' },
  { key: 'registrations', path: 'solicitudes', label: 'Solicitudes' },
] as const

export type TeamSectionKey = (typeof teamSections)[number]['key']

export function teamSectionUrl(path: string): string {
  return path ? `/mi-equipo/${path}` : '/mi-equipo'
}
