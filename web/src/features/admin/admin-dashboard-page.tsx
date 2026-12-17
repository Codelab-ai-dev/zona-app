import { Outlet } from 'react-router'

/** Super admin area: its sections are header tabs, each one a child route. */
export function AdminDashboardPage() {
  return (
    <div className="w-full">
      <h1 className="sr-only">Administración del Sistema</h1>
      <Outlet />
    </div>
  )
}
