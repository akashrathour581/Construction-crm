import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { toast } from '@/lib/toast'
import type { CrudService } from '@/services/createCrudService'
import type { ID, ListParams } from '@/types'

interface EntityKeys {
  all: () => readonly unknown[]
  list: (params?: ListParams) => readonly unknown[]
  detail: (id: ID) => readonly unknown[]
}

interface EntityHookConfig<TRecord, TPayload> {
  service: CrudService<TRecord, TPayload>
  keys: EntityKeys
  /** Used in toast copy: "Company created", "Company archived". */
  label: string
  /** Other caches this entity's writes invalidate (dashboard totals, timelines). */
  relatedKeys?: () => Array<readonly unknown[]>
}

/**
 * Builds the standard query/mutation hooks for a CRUD entity.
 *
 * Every module needs the same hooks with the same cache-invalidation and toast
 * behaviour; writing them once means a change to error handling applies everywhere.
 */
export function createEntityHooks<TRecord extends { id: ID }, TPayload>({
  service,
  keys,
  label,
  relatedKeys,
}: EntityHookConfig<TRecord, TPayload>) {
  function useInvalidate() {
    const queryClient = useQueryClient()
    return () => {
      void queryClient.invalidateQueries({ queryKey: keys.all() })
      relatedKeys?.().forEach((key) => {
        void queryClient.invalidateQueries({ queryKey: key })
      })
    }
  }

  function useList(params: ListParams, options: { enabled?: boolean } = {}) {
    return useQuery({
      queryKey: keys.list(params),
      queryFn: () => service.list(params),
      // Keep the previous page on screen while the next loads, so the table does not
      // collapse to a skeleton on every keystroke.
      placeholderData: (previous) => previous,
      enabled: options.enabled ?? true,
    })
  }

  function useDetail(id: ID | undefined) {
    return useQuery({
      queryKey: keys.detail(id ?? ''),
      queryFn: () => service.get(id!),
      enabled: Boolean(id),
    })
  }

  function useCreate() {
    const invalidate = useInvalidate()
    return useMutation({
      mutationFn: (payload: TPayload) => service.create(payload),
      onSuccess: () => {
        invalidate()
        toast.success(`${label} created`)
      },
      onError: (error) => toast.error(error, `Could not create the ${label.toLowerCase()}.`),
    })
  }

  function useUpdate() {
    const queryClient = useQueryClient()
    const invalidate = useInvalidate()
    return useMutation({
      mutationFn: ({ id, payload }: { id: ID; payload: Partial<TPayload> }) =>
        service.update(id, payload),
      onSuccess: (record) => {
        // Seed the detail cache from the response so the page updates without a refetch.
        queryClient.setQueryData(keys.detail(record.id), record)
        invalidate()
        toast.success(`${label} updated`)
      },
      onError: (error) => toast.error(error, `Could not update the ${label.toLowerCase()}.`),
    })
  }

  /** Archive rather than delete — the API never destroys a business record. */
  function useArchive() {
    const queryClient = useQueryClient()
    const invalidate = useInvalidate()
    return useMutation({
      mutationFn: ({ id, reason }: { id: ID; reason?: string }) => service.remove(id, reason),
      onSuccess: (_result, { id }) => {
        queryClient.removeQueries({ queryKey: keys.detail(id) })
        invalidate()
        toast.success(`${label} archived`, 'It can be restored from the archive.')
      },
      onError: (error) => toast.error(error, `Could not archive the ${label.toLowerCase()}.`),
    })
  }

  function useRestore() {
    const invalidate = useInvalidate()
    return useMutation({
      mutationFn: (id: ID) => service.restore(id),
      onSuccess: () => {
        invalidate()
        toast.success(`${label} restored`)
      },
      onError: (error) => toast.error(error, `Could not restore the ${label.toLowerCase()}.`),
    })
  }

  return { useList, useDetail, useCreate, useUpdate, useArchive, useRestore, useInvalidate }
}
