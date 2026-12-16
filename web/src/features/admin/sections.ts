/**
 * Super admin sections. Each one is its own route under /admin so the
 * dashboard header shows them as tabs, like the league admin and team owner.
 */
export const adminSections = [
  { path: '', label: 'Resumen' },
  { path: 'ligas', label: 'Ligas' },
  { path: 'usuarios', label: 'Usuarios' },
  { path: 'app-movil', label: 'App Móvil' },
] as const

export function adminSectionUrl(path: string): string {
  return path ? `/admin/${path}` : '/admin'
}
