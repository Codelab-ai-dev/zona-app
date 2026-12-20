import { Link } from 'react-router'

import type { TeamLookup } from './match-list'
import { Crest } from './public-shell'

/** Teams of the tournament, each linking to its public page. */
export function TeamsTab({ teams }: { teams: TeamLookup }) {
  const list = [...teams.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'))
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {list.map(([id, team]) => (
        <li key={id}>
          <Link
            to={`/equipos/${id}`}
            className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center transition hover:-translate-y-0.5 hover:border-gol-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 motion-reduce:hover:translate-y-0"
          >
            <Crest name={team.name} logo={team.logo} solid={false} className="size-16 rounded-full transition-colors group-hover:border-gol-400/50" />
            <span className="line-clamp-2 text-sm font-semibold text-white">{team.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
