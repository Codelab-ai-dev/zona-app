import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { Sponsor, SponsorInput, SponsorList } from '@/features/sponsors/sponsor'
import { api, type ApiError } from '@/lib/api/client'

import { competitionKeys } from './keys'

/** Public sponsor lists of the portal (features/public) start with this key. */
const publicSponsorsKey = ['sponsors-public'] as const

function useInvalidateSponsors(leagueId: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: competitionKeys.sponsors(leagueId) })
    void queryClient.invalidateQueries({ queryKey: publicSponsorsKey })
  }
}

/** Every sponsor of the league plus the plan's limit. */
export function useSponsors(leagueId: string | undefined) {
  return useQuery({
    queryKey: competitionKeys.sponsors(leagueId ?? ''),
    queryFn: ({ signal }) => api.get<SponsorList>(`/leagues/${leagueId}/sponsors/manage`, { signal }),
    enabled: Boolean(leagueId),
  })
}

export function useCreateSponsor(leagueId: string) {
  const invalidate = useInvalidateSponsors(leagueId)
  return useMutation({
    mutationFn: (data: SponsorInput) => api.post<Sponsor>(`/leagues/${leagueId}/sponsors`, data),
    onSuccess: () => {
      invalidate()
      toast.success('Patrocinador agregado')
    },
    // Field errors are shown in the form; the limit and the rest as a toast.
    onError: (error: ApiError) => {
      if (Object.keys(error.fields).length === 0) toast.error(error.message)
    },
  })
}

export function useUpdateSponsor(leagueId: string) {
  const invalidate = useInvalidateSponsors(leagueId)
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SponsorInput; quiet?: boolean }) => api.put<Sponsor>(`/sponsors/${id}`, data),
    onSuccess: (_, { quiet }) => {
      invalidate()
      if (!quiet) toast.success('Patrocinador actualizado')
    },
    onError: (error: ApiError) => {
      if (Object.keys(error.fields).length === 0) toast.error(error.message)
    },
  })
}

export function useDeleteSponsor(leagueId: string) {
  const invalidate = useInvalidateSponsors(leagueId)
  return useMutation({
    mutationFn: (id: string) => api.delete(`/sponsors/${id}`),
    onSuccess: () => {
      invalidate()
      toast.success('Patrocinador eliminado')
    },
    onError: (error: ApiError) => toast.error(error.message),
  })
}
