import { useState } from 'react'
import { Copy, Download, Loader2, RefreshCw, Smartphone, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { QueryState } from '@/components/states'
import { ApiError } from '@/lib/api/client'
import { useDeleteStorageObject, useGetStorageUrl, useStorageObjects, type StorageObject } from '../api'
import { formatDate, formatFileSize } from './apk-utils'
import { panel } from './admin-ui'
import { cn } from '@/lib/utils'

const fileName = (release: StorageObject) => release.key.split('/').pop() ?? release.key

/**
 * APK releases of one league: download link, delete with confirmation.
 * readOnly (league admins) hides deletion; the API also forbids it.
 */
export function ReleasesList({ leagueId, readOnly = false }: { leagueId: string; readOnly?: boolean }) {
  const releases = useStorageObjects('app_releases', leagueId)
  const getUrl = useGetStorageUrl()
  const deleteObject = useDeleteStorageObject()
  const [deleteConfirm, setDeleteConfirm] = useState<StorageObject | null>(null)

  const handleDownload = async (release: StorageObject) => {
    try {
      const result = await getUrl.mutateAsync(release.key)
      const a = document.createElement('a')
      a.href = result.url
      a.download = fileName(release)
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      toast.success('Descarga iniciada')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Error al obtener el enlace de descarga')
    }
  }

  const handleCopyLink = async (release: StorageObject) => {
    try {
      const result = await getUrl.mutateAsync(release.key)
      await navigator.clipboard.writeText(result.url)
      toast.success('Enlace copiado')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo copiar el enlace')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return
    try {
      await deleteObject.mutateAsync(deleteConfirm.key)
      toast.success('APK eliminado exitosamente')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Error al eliminar el archivo')
    }
    setDeleteConfirm(null)
  }

  return (
    <>
      <div className={cn(panel, 'space-y-4 p-4 sm:p-5')}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Versiones Disponibles</h3>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Actualizar versiones"
            onClick={() => void releases.refetch()}
            disabled={releases.isFetching}
            className="size-8 rounded-lg p-0 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div>
          <QueryState
            query={releases}
            loadingLabel="Cargando versiones…"
            isEmpty={(res) => res.data.length === 0}
            empty={
              <div className="py-8 text-center">
                <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-white/5">
                  <Smartphone className="size-6 text-white/40" aria-hidden="true" />
                </div>
                <p className="text-sm text-white/60">No hay versiones disponibles para esta liga</p>
              </div>
            }
          >
            {(res) => (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-xs text-white/50">Archivo</TableHead>
                      <TableHead className="text-xs text-white/50">Tamaño</TableHead>
                      <TableHead className="text-xs text-white/50">Fecha</TableHead>
                      <TableHead className="text-right text-xs text-white/50">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {res.data.map((release) => (
                      <TableRow key={release.key} className="border-white/10 hover:bg-white/[0.03]">
                        <TableCell className="text-sm font-medium text-white">
                          {fileName(release)}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums text-white/70">{formatFileSize(release.size)}</TableCell>
                        <TableCell className="text-sm text-white/70">{formatDate(release.created_at)}</TableCell>
                        <TableCell className="space-x-1 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Descargar ${fileName(release)}`}
                            onClick={() => void handleDownload(release)}
                            disabled={getUrl.isPending}
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Copiar enlace de ${fileName(release)}`}
                            onClick={() => void handleCopyLink(release)}
                            disabled={getUrl.isPending}
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          </Button>
                          {!readOnly && (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Eliminar ${fileName(release)}`}
                              onClick={() => setDeleteConfirm(release)}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </QueryState>
        </div>
      </div>

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent className="bg-slate-900 border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar APK</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que quieres eliminar "{deleteConfirm && fileName(deleteConfirm)}"? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-end gap-3">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleDelete()
              }}
              disabled={deleteObject.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteObject.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" aria-hidden="true" />}
              Eliminar
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
