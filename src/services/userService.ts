import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import { buildListQuery, toPage } from '@/api/pagination'
import type { DrfPaginated, ID, ListParams, Page, Role, SelectOption, User } from '@/types'

export const userService = {
  async list(params: ListParams = {}): Promise<Page<User>> {
    const data = await http.get<DrfPaginated<User>>(endpoints.users.list, {
      params: buildListQuery(params),
    })
    return toPage(data, params)
  },

  get(id: ID): Promise<User> {
    return http.get<User>(endpoints.users.detail(id))
  },

  /** Every active user, for owner/assignee pickers. */
  async options(): Promise<SelectOption[]> {
    const rows = await http.get<Array<{ id: ID; fullName: string }>>(endpoints.users.options)
    return rows.map((row) => ({ value: row.id, label: row.fullName }))
  },

  /** Requires `users:manage` — the API rejects it for anyone else. */
  updateUser(id: ID, payload: Partial<User> & { role?: Role }): Promise<User> {
    return http.patch<User>(endpoints.users.manage(id), payload)
  },

  setActive(id: ID, isActive: boolean): Promise<User> {
    return http.post<User>(endpoints.users.setActive(id), { isActive })
  },
}
