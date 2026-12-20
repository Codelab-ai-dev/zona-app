import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/lib/api/client'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Offline, still try once: the service worker may answer public pages
        // with the last saved copy. ('online' would pause the query forever.)
        networkMode: 'offlineFirst',
        refetchOnWindowFocus: false,
        // Retrying a 4xx never helps; retry network/5xx errors twice. Offline,
        // fail right away: a retry would wait for the network and leave the
        // page loading forever instead of showing "Revisa tu conexión".
        retry: (failureCount, error) =>
          navigator.onLine && !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2,
      },
    },
  })
}
