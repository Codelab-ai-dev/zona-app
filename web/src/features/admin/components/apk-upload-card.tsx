import { useState } from 'react'
import { FileArchive, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiError } from '@/lib/api/client'
import { useUploadStorage } from '../api'
import type { League } from '../types'
import { formatFileSize, validateApk } from './apk-utils'
import { panel } from './admin-ui'
import { cn } from '@/lib/utils'

interface ApkUploadCardProps {
  leagues: League[]
  leagueId: string
  onLeagueChange: (id: string) => void
}

/** League picker + APK file input + upload button (scope app_releases). */
export function ApkUploadCard({ leagues, leagueId, onLeagueChange }: ApkUploadCardProps) {
  const upload = useUploadStorage()
  const [file, setFile] = useState<File | null>(null)
  const [inputKey, setInputKey] = useState(0)

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0]
    if (!picked) return
    const problem = validateApk(picked)
    if (problem) {
      toast.error(problem)
      setFile(null)
      setInputKey((k) => k + 1)
      return
    }
    setFile(picked)
  }

  const handleUpload = async () => {
    if (!file || !leagueId) return
    const body = new FormData()
    body.append('file', file)
    body.append('scope', 'app_releases')
    body.append('scope_id', leagueId)
    try {
      await upload.mutateAsync(body)
      toast.success('APK subido exitosamente')
      setFile(null)
      setInputKey((k) => k + 1)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Error al subir el archivo')
    }
  }

  const step = 'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold'

  return (
    <div className={cn(panel, 'space-y-5 p-4 sm:p-5')}>
      <h3 className="flex items-center gap-2 text-base font-semibold text-white">
        <Upload className="size-4 text-gol-300" aria-hidden="true" />
        Subir APK
      </h3>

      <div className="space-y-2">
        <Label htmlFor="league-select" className="flex items-center gap-2 text-sm text-white/80">
          <span className={cn(step, 'bg-gol-400 text-slate-950')} aria-hidden="true">1</span>
          Seleccionar Liga *
        </Label>
        <Select value={leagueId} onValueChange={onLeagueChange}>
          <SelectTrigger id="league-select" className="h-10 w-full border-white/15 bg-white/5 text-white">
            <SelectValue placeholder="Elige una liga" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-slate-900">
            {leagues.map((league) => (
              <SelectItem key={league.id} value={league.id} className="text-white hover:bg-slate-800">
                {league.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className={cn('space-y-3 border-t border-white/10 pt-4', !leagueId && 'opacity-50')}>
        <p className="flex items-center gap-2 text-sm text-white/80">
          <span className={cn(step, leagueId ? 'bg-gol-400 text-slate-950' : 'bg-white/10 text-white/60')} aria-hidden="true">2</span>
          Elige el archivo y súbelo
        </p>
        {leagueId ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="apk-upload" className="flex items-center gap-1 text-xs text-white/60">
                <FileArchive className="size-3.5" aria-hidden="true" />
                Seleccionar APK (máx. 150MB) *
              </Label>
              <Input
                key={inputKey}
                id="apk-upload"
                type="file"
                accept=".apk"
                onChange={handleFile}
                disabled={upload.isPending}
                className="h-auto cursor-pointer rounded-xl border-dashed border-white/20 bg-white/5 py-3 text-white file:mr-3 file:rounded-md file:border-0 file:bg-gol-400/15 file:px-3 file:py-1 file:text-gol-200"
              />
              {file && (
                <div className="flex items-center gap-3 rounded-xl border border-gol-400/20 bg-gol-400/5 p-3">
                  <FileArchive className="size-5 shrink-0 text-gol-300" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{file.name}</p>
                    <p className="text-xs text-white/50">{formatFileSize(file.size)}</p>
                  </div>
                </div>
              )}
            </div>
            <Button onClick={handleUpload} disabled={upload.isPending || !file} className="h-10 w-full border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              {upload.isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
              {upload.isPending ? 'Subiendo…' : 'Subir APK'}
            </Button>
          </>
        ) : (
          <p className="text-xs text-white/50">Primero elige la liga a la que pertenece la app.</p>
        )}
      </div>
    </div>
  )
}
