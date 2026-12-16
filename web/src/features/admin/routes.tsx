import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import type { Area } from '@/app/area'

import { adminSections, adminSectionUrl } from './sections'

const AdminDashboardPage = lazy(() => import('./admin-dashboard-page').then((m) => ({ default: m.AdminDashboardPage })))
const SystemStats = lazy(() => import('./components/system-stats').then((m) => ({ default: m.SystemStats })))
const LeagueManagement = lazy(() => import('./components/league-management').then((m) => ({ default: m.LeagueManagement })))
const UsersManagement = lazy(() => import('./components/users-management').then((m) => ({ default: m.UsersManagement })))
const AppReleases = lazy(() => import('./components/app-releases').then((m) => ({ default: m.AppReleases })))

const dashboardRoutes: RouteObject[] = [
  {
    path: 'admin',
    Component: AdminDashboardPage,
    children: [
      { index: true, Component: SystemStats },
      { path: 'ligas', Component: LeagueManagement },
      { path: 'usuarios', Component: UsersManagement },
      { path: 'app-movil', Component: AppReleases },
    ],
  },
]

/** Routes and navigation of this area. Owned by the area's port. */
export const area: Area = {
  dashboardRoutes: {
    roles: ['super_admin'],
    routes: dashboardRoutes,
  },
  nav: adminSections.map(({ path, label }) => ({ to: adminSectionUrl(path), label, roles: ['super_admin'] })),
}
