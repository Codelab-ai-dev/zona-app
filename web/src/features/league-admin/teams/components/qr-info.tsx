import { Info, ListChecks } from 'lucide-react'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl'

/** Static explanations of the QR batch screen (copied from the original app). */
export function QRInfo() {
  return (
    <div className="space-y-4">
      <section className={panel}>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <ListChecks className="size-4 text-gol-300" aria-hidden="true" />
          ¿Qué hace esta función?
        </h2>
        <ul className="space-y-2 text-xs leading-relaxed text-white/65">
          {[
            'Encuentra todos los jugadores activos de los equipos seleccionados',
            'Regenera el código QR de cada jugador con el formato correcto',
            'Incluye: ID, nombre, equipo, número de camiseta y liga',
          ].map((item) => (
            <li key={item} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gol-400" aria-hidden="true" />
              {item}
            </li>
          ))}
          <li className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gol-400" aria-hidden="true" />
            <strong className="font-semibold text-white">Normaliza nombres con ñ, acentos y caracteres especiales</strong>
          </li>
          <li className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gol-400" aria-hidden="true" />
            Muestra un reporte detallado de los resultados
          </li>
        </ul>
      </section>

      <section className={panel}>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
          <Info className="size-4 text-sky-300" aria-hidden="true" />
          Normalización de Caracteres Especiales
        </h2>
        <p className="text-xs leading-relaxed text-white/65">
          Para asegurar compatibilidad con los escáneres QR, los nombres con caracteres especiales se normalizan automáticamente:
        </p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
          <dt className="text-white/50">Acentos:</dt>
          <dd className="font-mono text-white/85">á→a, é→e, í→i, ó→o, ú→u</dd>
          <dt className="text-white/50">Eñe:</dt>
          <dd className="font-mono text-white/85">ñ→n</dd>
          <dt className="text-white/50">Otros:</dt>
          <dd className="font-mono text-white/85">ü→u, ç→c</dd>
        </dl>
        <p className="mt-3 rounded-lg bg-white/[0.04] p-2.5 text-xs leading-relaxed text-white/65">
          <strong className="text-white">Importante:</strong> El nombre original del jugador NO cambia en la base de datos. Solo se normaliza dentro del código QR para evitar errores de escaneo.
        </p>
      </section>

      <p className="px-1 text-xs leading-relaxed text-white/45">
        <strong className="text-white/70">Nota:</strong> Esta operación no modifica los datos de los jugadores, solo regenera los códigos QR con toda la información necesaria para que la app móvil los pueda escanear correctamente.
      </p>
    </div>
  )
}
