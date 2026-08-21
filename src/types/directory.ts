import type { Auditable, ID, ISODateString } from './common'
import type { UserSummary } from './user'

/**
 * The shared directory. Clients, owners, general contractors, architects,
 * subcontractors and vendors are all `Company` rows — there is no second address book
 * for the bidding side.
 */
export const COMPANY_TYPES = [
  'Client',
  'Owner/Developer',
  'General Contractor',
  'Architect',
  'Engineer',
  'Subcontractor',
  'Vendor/Supplier',
  'Consultant',
  'Other',
] as const

export type CompanyType = (typeof COMPANY_TYPES)[number]

/** Company types that can be invited to quote a package. */
export const BID_PARTY_TYPES: CompanyType[] = ['Subcontractor', 'Vendor/Supplier']

export const RELATIONSHIPS = ['Prospect', 'Active', 'Preferred', 'Inactive', 'Do Not Use'] as const

export type Relationship = (typeof RELATIONSHIPS)[number]

export interface Trade {
  id: ID
  name: string
  slug: string
  sortOrder: number
}

export interface Company extends Auditable {
  id: ID
  name: string
  companyType: CompanyType
  trades: Trade[]
  phone: string
  email: string
  website: string
  addressLine1: string
  city: string
  state: string
  postalCode: string
  location: string
  relationship: Relationship
  isActive: boolean
  owner: UserSummary | null
  notes: string
  /** Present only for roles with `confidential:view` — absent otherwise. */
  confidentialNotes?: string
  prequalified: boolean
  licenseNumber: string
  insuranceExpiresOn: string | null
  primaryContact: ContactSummary | null
  contactCount: number
  lastInteractionAt: ISODateString | null
  isArchived: boolean
  archivedAt: ISODateString | null
  archivedBy: UserSummary | null
  archiveReason: string
  createdBy: UserSummary | null
}

export interface CompanyPayload {
  name: string
  companyType: CompanyType
  phone: string
  email: string
  website: string
  addressLine1: string
  city: string
  state: string
  postalCode: string
  relationship: Relationship
  isActive: boolean
  ownerId?: ID | null
  tradeIds?: ID[]
  notes: string
  confidentialNotes?: string
  prequalified?: boolean
  licenseNumber?: string
  insuranceExpiresOn?: string | null
}

export interface ContactSummary {
  id: ID
  fullName: string
  jobTitle: string
  email: string
  phone: string
  mobile: string
  isPrimary: boolean
}

export interface Contact extends Auditable {
  id: ID
  firstName: string
  lastName: string
  fullName: string
  company: ID
  companyName: string
  jobTitle: string
  email: string
  phone: string
  mobile: string
  isPrimary: boolean
  isActive: boolean
  notes: string
  owner: UserSummary | null
  lastInteractionAt: ISODateString | null
  isArchived: boolean
  archivedAt: ISODateString | null
  archivedBy: UserSummary | null
  archiveReason: string
  createdBy: UserSummary | null
}

export interface ContactPayload {
  firstName: string
  lastName: string
  company: ID
  jobTitle: string
  email: string
  phone: string
  mobile: string
  isPrimary: boolean
  isActive: boolean
  notes: string
  ownerId?: ID | null
}

// ------------------------------------------------------------------ unified views
export type DirectoryKind = 'company' | 'contact'

export const DIRECTORY_KINDS: DirectoryKind[] = ['company', 'contact']

export const DIRECTORY_KIND_LABELS: Record<DirectoryKind, string> = {
  company: 'Company',
  contact: 'Contact',
}

export interface DirectoryEntry {
  id: string
  recordId: ID
  kind: DirectoryKind
  name: string
  subtitle: string
  organisation: string | null
  email: string
  phone: string
  location: string
  tags: string[]
  status: string
  href: string
  lastInteractionAt: ISODateString | null
}

export interface DirectoryParams {
  search?: string
  kinds?: DirectoryKind[]
  page?: number
  pageSize?: number
}

export interface GlobalSearchResult {
  id: string
  kind: 'company' | 'contact' | 'opportunity' | 'project' | 'bidder'
  title: string
  subtitle: string
  href: string
}
