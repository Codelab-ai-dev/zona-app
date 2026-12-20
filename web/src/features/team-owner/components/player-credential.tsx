import { useMemo, useRef, useState, type RefObject } from 'react'
import QRCode from 'react-qr-code'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Download, IdCard, Info, Printer } from 'lucide-react'
import { toast } from 'sonner'

import type { Player } from '../types'
import { buildPlayerQrPayload } from './credential-qr'
import { buildCredentialPrintHtml, getPlayerInitials } from './credential-print'

interface PlayerCredentialProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  player: Player
  teamName: string
  teamLogo?: string
  leagueId?: string
  /** Coaching staff reuse this card: role instead of position, no jersey, own QR payload. */
  staff?: { qrValue: string }
}

const CARD_WIDTH = 344
const CARD_HEIGHT = 217

export function PlayerCredential({ open, onOpenChange, player, teamName, teamLogo, leagueId, staff }: PlayerCredentialProps) {
  const [printing, setPrinting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const qrRef = useRef<HTMLDivElement>(null)

  // Computed once per player so the QR does not change on every render.
  const qrData = useMemo(
    () => staff?.qrValue ?? buildPlayerQrPayload(player, { leagueId }),
    [player, leagueId, staff?.qrValue],
  )

  const handlePrint = () => {
    setPrinting(true)
    try {
      const qrElement = qrRef.current?.querySelector('svg')
      if (!qrElement) throw new Error('QR no encontrado')
      const printWindow = window.open('', '_blank')
      if (!printWindow) throw new Error('No se pudo abrir ventana de impresión')

      printWindow.document.write(
        buildCredentialPrintHtml({
          player,
          teamName,
          teamLogo,
          qrSvg: new XMLSerializer().serializeToString(qrElement),
          showJersey: !staff,
        }),
      )
      printWindow.document.close()
      printWindow.onload = () => {
        printWindow.print()
        printWindow.close()
        setPrinting(false)
      }
    } catch (error) {
      console.error('Error imprimiendo credencial:', error)
      toast.error('Error al imprimir la credencial')
      setPrinting(false)
    }
  }

  const handleDownload = async () => {
    setDownloading(true)
    try {
      if (!cardRef.current) throw new Error('Elemento de credencial no encontrado')
      const html2canvas = (await import('html2canvas-pro')).default
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: null,
        scale: 4,
        useCORS: true,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        // Draw the card on its own at the page origin: the dialog is centred
        // with a transform and the stage scales the card down on phones, and
        // html2canvas would otherwise clip or shift it.
        onclone: (doc, el) => {
          doc.body.appendChild(el)
          Object.assign(el.style, { position: 'fixed', left: '0', top: '0', transform: 'none', margin: '0' })
        },
      })

      const link = document.createElement('a')
      link.download = `credencial-${player.name.replace(/\s+/g, '_')}-${Date.now()}.png`
      link.href = canvas.toDataURL('image/png', 1.0)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      toast.success('Credencial descargada exitosamente')
    } catch (error) {
      console.error('Error descargando credencial:', error)
      toast.error('Error al descargar la credencial')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto border-slate-800 bg-slate-950 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-white">
            <IdCard className="size-5 text-gol-300" aria-hidden="true" />
            {staff ? 'Credencial de Cuerpo Técnico' : 'Credencial de Jugador'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">Credencial imprimible para {player.name}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* The card keeps its real size (85.6 x 54 mm at ~4 px/mm); on phones the stage scales it down. */}
          <div className="flex justify-center overflow-hidden rounded-2xl border border-slate-800 bg-[radial-gradient(circle_at_50%_0%,rgba(163,255,18,0.08),transparent_70%)] px-2 py-6 sm:py-8">
            <div className="h-[163px] w-[258px] min-[420px]:h-[217px] min-[420px]:w-[344px]">
              <div className="origin-top-left scale-75 min-[420px]:scale-100">
                <CredentialCard
                  cardRef={cardRef}
                  qrRef={qrRef}
                  player={player}
                  teamName={teamName}
                  teamLogo={teamLogo}
                  qrData={qrData}
                  showJersey={!staff}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <section aria-labelledby="credential-player-info" className={panel}>
              <h4 id="credential-player-info" className="mb-2 text-sm font-semibold text-white">
                {staff ? 'Información del Miembro' : 'Información del Jugador'}
              </h4>
              <dl className="space-y-1 text-sm">
                <Row term="Nombre" value={player.name} />
                <Row term={staff ? 'Rol' : 'Posición'} value={player.position} />
                {!staff && <Row term="Número" value={`#${player.jersey_number}`} />}
                <Row term="Equipo" value={teamName} />
              </dl>
            </section>
            <section aria-labelledby="credential-specs" className={panel}>
              <h4 id="credential-specs" className="mb-2 text-sm font-semibold text-white">
                Especificaciones
              </h4>
              <dl className="space-y-1 text-sm">
                <Row term="Tamaño" value="85.6 x 53.98 mm" />
                <Row term="Formato" value="Tarjeta estándar" />
                <Row term="QR" value="Código de identificación" />
                <Row term="Logo" value={teamLogo ? 'Incluido' : 'No disponible'} />
              </dl>
            </section>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Button onClick={handlePrint} disabled={printing} className="h-11 rounded-xl bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <Printer className="size-4" aria-hidden="true" />
              {printing ? 'Imprimiendo...' : 'Imprimir'}
            </Button>
            <Button
              onClick={() => void handleDownload()}
              disabled={downloading}
              variant="outline"
              className="h-11 rounded-xl border-slate-700 bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
            >
              <Download className="size-4" aria-hidden="true" />
              {downloading ? 'Descargando...' : 'Descargar PNG'}
            </Button>
          </div>

          <div className={panel}>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <Info className="size-4 text-gol-300" aria-hidden="true" />
              Instrucciones
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm text-slate-300 marker:text-gol-400">
              <li>Imprime en papel de alta calidad o cartulina</li>
              <li>Utiliza una plastificadora para mayor durabilidad</li>
              <li>El código QR debe ser legible para escáneres</li>
              <li>Mantén la credencial en lugar visible durante los partidos</li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const panel = 'rounded-xl border border-slate-800 bg-slate-900/60 p-4'

// The card uses literal colors (no Tailwind opacity modifiers) so html2canvas
// draws it exactly as shown.
const INK = '#0B1220'
const GREEN = '#A3FF12'

interface CredentialCardProps {
  cardRef: RefObject<HTMLDivElement | null>
  qrRef: RefObject<HTMLDivElement | null>
  player: Player
  teamName: string
  teamLogo?: string
  qrData: string
  showJersey: boolean
}

function CredentialCard({ cardRef, qrRef, player, teamName, teamLogo, qrData, showJersey }: CredentialCardProps) {
  return (
    <div
      ref={cardRef}
      data-testid="credential-card"
      className="relative flex flex-col overflow-hidden rounded-[14px] font-sans"
      style={{ width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px`, background: INK, color: '#FFFFFF' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, transparent 58%, rgba(163,255,18,0.10) 58%, rgba(163,255,18,0.10) 64%, transparent 64%, transparent 69%, rgba(163,255,18,0.06) 69%, rgba(163,255,18,0.06) 75%, transparent 75%)',
        }}
      />

      <div className="relative flex items-center gap-2.5 px-3 pt-3">
        <div
          className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg p-[3px]"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
        >
          {teamLogo ? (
            <img src={teamLogo} alt={`Logo ${teamName}`} className="size-full object-contain" crossOrigin="anonymous" />
          ) : (
            <span className="font-display text-[11px] font-extrabold" style={{ color: GREEN }}>
              {getPlayerInitials(teamName)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate font-display text-[13px] font-extrabold uppercase leading-tight tracking-wide">
            {teamName.toUpperCase()}
          </h3>
          <p className="m-0 text-[8.5px] font-bold uppercase tracking-[0.18em]" style={{ color: GREEN }}>
            {showJersey ? 'Credencial oficial' : 'Cuerpo técnico'}
          </p>
        </div>
        <img src="/brand/zona-gol-simbolo.svg" alt="Zona Gol" className="h-6 w-auto shrink-0" />
      </div>

      <div className="relative flex flex-1 items-center gap-3 px-3">
        <div
          className="h-[78px] w-[62px] shrink-0 overflow-hidden rounded-md"
          style={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.15)' }}
        >
          {player.photo ? (
            <img src={player.photo} alt={player.name} className="size-full object-cover" crossOrigin="anonymous" />
          ) : (
            <div className="grid size-full place-items-center">
              <span className="font-display text-sm font-extrabold" style={{ color: '#CBD5E1' }}>
                {getPlayerInitials(player.name)}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="m-0 line-clamp-2 font-display text-[14px] font-extrabold leading-tight">{player.name}</h4>
          <p className="m-0 mt-0.5 truncate text-[11px] font-medium" style={{ color: 'rgba(255,255,255,0.65)' }}>
            {player.position}
          </p>
          {showJersey && (
            <p className="m-0 mt-1.5 flex items-baseline gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.5)' }}>
                No.
              </span>
              <span className="font-display text-[26px] font-extrabold leading-none" style={{ color: GREEN }}>
                {player.jersey_number}
              </span>
            </p>
          )}
        </div>

        <div ref={qrRef} className="shrink-0 rounded-md bg-white p-1.5">
          <QRCode value={qrData} size={84} level="M" fgColor="#000000" bgColor="#ffffff" />
        </div>
      </div>

      <div
        className="relative mt-2 flex h-[22px] items-center justify-between px-3 text-[9px] font-bold uppercase tracking-wider"
        style={{ background: GREEN, color: INK }}
      >
        <span>ID: {player.id.slice(-8).toUpperCase()}</span>
        <span>Zona Gol</span>
      </div>
    </div>
  )
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex gap-1">
      <dt className="text-slate-400">{term}:</dt>
      <dd className="min-w-0 truncate text-slate-100">{value}</dd>
    </div>
  )
}
