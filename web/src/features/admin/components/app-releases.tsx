import { useState } from 'react'
import { Smartphone } from 'lucide-react'

import { QueryState } from '@/components/states'
import { cn } from '@/lib/utils'

import { useAdminLeagues } from '../api'
import { PageHeader, panel } from './admin-ui'
import { ApkUploadCard } from './apk-upload-card'
import { ReleasesList } from './releases-list'

/** Super admin: upload and manage the Android APK releases of every league. */
export function AppReleases() {
  // /leagues/admin lists every league, including inactive ones.
  const leagues = useAdminLeagues({ limit: 100 })
  const [leagueId, setLeagueId] = useState('')

  return (
    <div className="space-y-6">
      <PageHeader title="Gestión de Versiones APK" subtitle="Sube y administra la app de Android de cada liga" />

      <QueryState query={leagues} loadingLabel="Cargando ligas…" isEmpty={(res) => res.data.length === 0}>
        {(res) => (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <ApkUploadCard leagues={res.data} leagueId={leagueId} onLeagueChange={setLeagueId} />
            {leagueId ? (
              <ReleasesList leagueId={leagueId} />
            ) : (
              <div className={cn(panel, 'flex flex-col items-center justify-center gap-3 border-dashed px-6 py-12 text-center')}>
                <span className="flex size-12 items-center justify-center rounded-xl bg-gol-400/10 text-gol-300">
                  <Smartphone className="size-6" aria-hidden="true" />
                </span>
                <p className="text-sm text-white/60">Elige una liga para ver sus versiones publicadas.</p>
              </div>
            )}
          </div>
        )}
      </QueryState>
    </div>
  )
}
