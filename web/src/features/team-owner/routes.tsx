import { lazy } from 'react'
import type { Area } from '@/app/area'

import { teamSections, teamSectionUrl } from './sections'

const DashboardPage = lazy(() => import('./dashboard-page').then((m) => ({ default: m.DashboardPage })))
const TeamSection = lazy(() => import('./dashboard-page').then((m) => ({ default: m.TeamSection })))

export const area: Area = {
  dashboardRoutes: {
    roles: ['team_owner'],
    routes: [
      {
        path: 'mi-equipo',
        element: <DashboardPage />,
        children: teamSections.map(({ key, path }) =>
          path ? { path, element: <TeamSection section={key} /> } : { index: true, element: <TeamSection section={key} /> },
        ),
      },
    ],
  },
  nav: teamSections.map(({ path, label }) => ({ to: teamSectionUrl(path), label, roles: ['team_owner'] })),
}
