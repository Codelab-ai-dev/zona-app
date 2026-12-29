import { SponsorsPage } from '../components/sponsors-page'
import { LeagueScope } from '../league-scope'

export function SponsorsPageComponent() {
  return <LeagueScope>{(leagueId) => <SponsorsPage leagueId={leagueId} />}</LeagueScope>
}
