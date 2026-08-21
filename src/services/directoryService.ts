import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import { toPage } from '@/api/pagination'
import type {
  Company,
  CompanyPayload,
  Contact,
  ContactPayload,
  DirectoryEntry,
  DirectoryParams,
  DrfPaginated,
  GlobalSearchResult,
  ID,
  Page,
  SelectOption,
  Trade,
} from '@/types'

import { createCrudService } from './createCrudService'

export const companyService = {
  ...createCrudService<Company, CompanyPayload>(endpoints.companies),

  /** Unpaginated list for select inputs, honouring the same filters as the table. */
  async options(companyType?: string): Promise<SelectOption[]> {
    const rows = await http.get<Array<{ id: ID; name: string }>>(endpoints.companies.options, {
      params: companyType ? { companyType } : undefined,
    })
    return rows.map((row) => ({ value: row.id, label: row.name }))
  },
}

export const contactService = {
  ...createCrudService<Contact, ContactPayload>(endpoints.contacts),

  /** Contacts for a picker, optionally narrowed to one company. */
  async options(companyId?: ID): Promise<SelectOption[]> {
    const page = await contactService.list({
      pageSize: 200,
      ordering: 'firstName',
      filters: companyId ? { company: companyId } : undefined,
    })
    return page.results.map((contact) => ({
      value: contact.id,
      label: contact.jobTitle ? `${contact.fullName} — ${contact.jobTitle}` : contact.fullName,
    }))
  },
}

export const tradeService = {
  async list(): Promise<Trade[]> {
    const data = await http.get<DrfPaginated<Trade> | Trade[]>(endpoints.trades.list)
    return Array.isArray(data) ? data : data.results
  },

  async options(): Promise<SelectOption[]> {
    const trades = await tradeService.list()
    return trades.map((trade) => ({ value: trade.id, label: trade.name }))
  },
}

/**
 * The one shared directory. Companies and contacts are merged server-side so users have
 * a single place to look someone up.
 */
export const directoryService = {
  async list(params: DirectoryParams = {}): Promise<Page<DirectoryEntry>> {
    const data = await http.get<DrfPaginated<DirectoryEntry>>(endpoints.directory.list, {
      params: {
        page: params.page && params.page > 1 ? params.page : undefined,
        pageSize: params.pageSize ?? 25,
        search: params.search?.trim() || undefined,
        kinds: params.kinds?.length ? params.kinds.join(',') : undefined,
      },
    })
    return toPage(data, { page: params.page, pageSize: params.pageSize })
  },

  /** Backs the header's global search. */
  search(term: string): Promise<GlobalSearchResult[]> {
    return http.get<GlobalSearchResult[]>(endpoints.directory.search, {
      params: { search: term },
    })
  },
}
