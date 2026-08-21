import { http } from '@/api/client'
import { buildListQuery, toPage } from '@/api/pagination'
import type { DrfPaginated, ID, ListParams, Page } from '@/types'

interface CrudEndpoints {
  list: string
  create: string
  detail: (id: ID) => string
  update: (id: ID) => string
  remove: (id: ID) => string
  archive: (id: ID) => string
  restore: (id: ID) => string
}

/**
 * Standard calls for a DRF `ModelViewSet` built on `BusinessViewSet`.
 *
 * `remove()` is a soft delete: the API maps `DELETE` to archive, so the record and its
 * timeline survive and can be restored (Module 17).
 */
export function createCrudService<TRecord, TPayload>(endpoints: CrudEndpoints) {
  return {
    async list(params: ListParams = {}): Promise<Page<TRecord>> {
      const data = await http.get<DrfPaginated<TRecord> | TRecord[]>(endpoints.list, {
        params: buildListQuery(params),
      })
      return toPage(data, params)
    },

    get(id: ID): Promise<TRecord> {
      return http.get<TRecord>(endpoints.detail(id))
    },

    create(payload: TPayload): Promise<TRecord> {
      return http.post<TRecord>(endpoints.create, payload)
    },

    update(id: ID, payload: Partial<TPayload>): Promise<TRecord> {
      return http.patch<TRecord>(endpoints.update(id), payload)
    },

    /** Archives the record — the API never hard-deletes a business record. */
    remove(id: ID, reason = ''): Promise<void> {
      return http.delete<void>(endpoints.remove(id), { data: { reason } })
    },

    archive(id: ID, reason = ''): Promise<TRecord> {
      return http.post<TRecord>(endpoints.archive(id), { reason })
    },

    restore(id: ID): Promise<TRecord> {
      return http.post<TRecord>(endpoints.restore(id), {})
    },
  }
}

export type CrudService<TRecord, TPayload> = ReturnType<
  typeof createCrudService<TRecord, TPayload>
>
