import { useQuery } from '@tanstack/react-query'

import { createEntityHooks } from '@/hooks/createEntityHooks'
import { queryKeys } from '@/lib/queryKeys'
import { companyService, contactService, directoryService, tradeService } from '@/services'
import type {
  Company,
  CompanyPayload,
  Contact,
  ContactPayload,
  DirectoryParams,
  ID,
} from '@/types'

// ------------------------------------------------------------------- companies
const companyHooks = createEntityHooks<Company, CompanyPayload>({
  service: companyService,
  keys: queryKeys.companies,
  label: 'Company',
  // A renamed company changes denormalised names on contacts, bidders and the directory.
  relatedKeys: () => [
    queryKeys.contacts.all(),
    queryKeys.directory.all(),
    queryKeys.bidders.all(),
  ],
})

export const useCompaniesQuery = companyHooks.useList
export const useCompanyQuery = companyHooks.useDetail
export const useCreateCompany = companyHooks.useCreate
export const useUpdateCompany = companyHooks.useUpdate
export const useArchiveCompany = companyHooks.useArchive
export const useRestoreCompany = companyHooks.useRestore

export function useCompanyOptions(companyType?: string) {
  return useQuery({
    queryKey: queryKeys.companies.options(companyType),
    queryFn: () => companyService.options(companyType),
    staleTime: 5 * 60_000,
  })
}

// -------------------------------------------------------------------- contacts
const contactHooks = createEntityHooks<Contact, ContactPayload>({
  service: contactService,
  keys: queryKeys.contacts,
  label: 'Contact',
  relatedKeys: () => [queryKeys.companies.all(), queryKeys.directory.all()],
})

export const useContactsQuery = contactHooks.useList
export const useContactQuery = contactHooks.useDetail
export const useCreateContact = contactHooks.useCreate
export const useUpdateContact = contactHooks.useUpdate
export const useArchiveContact = contactHooks.useArchive

export function useContactOptions(companyId?: ID) {
  return useQuery({
    queryKey: queryKeys.contacts.options(companyId),
    queryFn: () => contactService.options(companyId),
    staleTime: 60_000,
  })
}

// ---------------------------------------------------------------------- trades
export function useTradeOptions() {
  return useQuery({
    queryKey: queryKeys.trades(),
    queryFn: () => tradeService.options(),
    staleTime: 30 * 60_000,
  })
}

// ----------------------------------------------------------- unified directory
export function useDirectoryQuery(params: DirectoryParams) {
  return useQuery({
    queryKey: queryKeys.directory.list(params),
    queryFn: () => directoryService.list(params),
    placeholderData: (previous) => previous,
  })
}
