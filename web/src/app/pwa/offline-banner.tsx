import { WifiOff } from 'lucide-react'

import { useOnline } from './use-online'

/**
 * Shown while the device is offline. The service worker answers public pages
 * with the last saved copy, so the notice says the data may be out of date;
 * saving changes needs a connection.
 */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none"
    >
      <p className="pointer-events-auto flex max-w-xl items-start gap-2.5 rounded-xl border border-amber-400/30 bg-slate-900/95 px-4 py-2.5 text-sm text-slate-200 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.7)] backdrop-blur">
        <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-white">Sin conexión.</strong> Estás viendo la última información guardada; puede no estar
          actualizada. Para guardar cambios necesitas conexión.
        </span>
      </p>
    </div>
  )
}
