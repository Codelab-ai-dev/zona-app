import { useState } from 'react'
import { Outlet, useOutletContext } from 'react-router'

import type { MyTeam } from './types'
import { QueryState } from '@/components/states'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import { TeamOverviewPage } from './pages/team-overview-page'
import { TeamStandingsPage } from './pages/team-standings-page'
import { TeamCalendarPage } from './pages/team-calendar-page'
import { TeamRecordPage } from './pages/team-record-page'
import { TeamScorersPage } from './pages/team-scorers-page'
import { PlayerManagementPage } from './pages/player-management-page'
import { CoachingStaffPage } from './pages/coaching-staff-page'
import { PlayerRegistrationPage } from './pages/player-registration-page'
import { TeamInfoPage } from './pages/team-info-page'
import { TeamUniformsPage } from './pages/team-uniforms-page'
import { TeamSettingsPage } from './pages/team-settings-page'
import { useMyTeams, useTeam } from './api'

import type { TeamSectionKey } from './sections'

/**
 * Team owner dashboard layout. An owner may have several teams (GET /my-teams),
 * so the team comes from that list, never from the profile. The sections are
 * child routes (tabs in the dashboard header) and get the team from here.
 */
export function DashboardPage() {
  const myTeams = useMyTeams()

  return (
    <QueryState
      query={myTeams}
      loadingLabel="Cargando equipo…"
      isEmpty={(res) => res.data.length === 0}
      empty={
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-white drop-shadow-lg mb-4">Equipo No Asignado</h1>
          <p className="text-white/80 drop-shadow mb-4">No tienes un equipo asignado todavía.</p>
          <p className="text-white/70 drop-shadow text-sm">Contacta al administrador de liga para que te asigne un equipo.</p>
        </div>
      }
    >
      {(res) => <TeamWorkspace teams={res.data} />}
    </QueryState>
  )
}

function RegistrationsTab({ teamId }: { teamId: string }) {
  const team = useTeam(teamId)
  return (
    <QueryState query={team} loadingLabel="Cargando equipo…">
      {(data) => <PlayerRegistrationPage teamId={teamId} tournamentId={data.tournament_id} />}
    </QueryState>
  )
}

/** Context handed to each section route. */
type TeamContext = { teamId: string }

function TeamWorkspace({ teams }: { teams: MyTeam[] }) {
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id ?? '')
  const teamId = teams.some((t) => t.id === selectedTeamId) ? selectedTeamId : (teams[0]?.id ?? '')

  return (
    <section>
      <h1 className="sr-only">Mi Equipo</h1>
      {teams.length > 1 && (
        <div className="mb-4 max-w-xs space-y-2">
          <Label htmlFor="team-selector" className="text-gray-400 text-sm">Equipo</Label>
          <Select value={teamId} onValueChange={setSelectedTeamId}>
            <SelectTrigger id="team-selector" className="w-full bg-slate-800/50 border-white/10 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-white/10">
              {teams.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-white hover:bg-slate-800">
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {/* key resets page-local state (dialogs, forms) on team change */}
      <div key={teamId}>
        <Outlet context={{ teamId } satisfies TeamContext} />
      </div>
    </section>
  )
}

/** One team owner section, rendered as a child route of the dashboard. */
export function TeamSection({ section }: { section: TeamSectionKey }) {
  const { teamId } = useOutletContext<TeamContext>()
  switch (section) {
    case 'overview':
      return <TeamOverviewPage teamId={teamId} />
    case 'standings':
      return <TeamStandingsPage teamId={teamId} />
    case 'calendar':
      return <TeamCalendarPage teamId={teamId} />
    case 'record':
      return <TeamRecordPage teamId={teamId} />
    case 'scorers':
      return <TeamScorersPage teamId={teamId} />
    case 'players':
      return <PlayerManagementPage teamId={teamId} />
    case 'coaching':
      return <CoachingStaffPage teamId={teamId} />
    case 'team':
      return <TeamInfoPage teamId={teamId} />
    case 'uniforms':
      return <TeamUniformsPage teamId={teamId} />
    case 'settings':
      return <TeamSettingsPage />
    case 'registrations':
      return <RegistrationsTab teamId={teamId} />
  }
}
