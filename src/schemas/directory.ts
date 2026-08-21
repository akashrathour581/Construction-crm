import { z } from 'zod'

import { COMPANY_TYPES, RELATIONSHIPS } from '@/types'

import {
  dateField,
  emailField,
  idField,
  optionalString,
  phoneField,
  requiredString,
  urlField,
} from './common'

export const companySchema = z.object({
  name: requiredString('Company name'),
  companyType: z.enum(COMPANY_TYPES),
  phone: phoneField(),
  email: emailField('Email address', false),
  website: urlField(),
  addressLine1: optionalString(200),
  city: optionalString(100),
  state: optionalString(50),
  postalCode: optionalString(20),
  relationship: z.enum(RELATIONSHIPS),
  isActive: z.boolean(),
  ownerId: idField('Record owner', false),
  tradeIds: z.array(z.string()),
  notes: optionalString(),
  // Subcontractor qualification — only shown when the type is a bid party.
  prequalified: z.boolean(),
  licenseNumber: optionalString(60),
  insuranceExpiresOn: dateField('Insurance expiry', false),
})

export type CompanyFormValues = z.infer<typeof companySchema>

export const contactSchema = z.object({
  firstName: requiredString('First name', 80),
  lastName: requiredString('Last name', 80),
  company: idField('Company'),
  jobTitle: optionalString(120),
  email: emailField('Email address', false),
  phone: phoneField(),
  mobile: phoneField(),
  isPrimary: z.boolean(),
  isActive: z.boolean(),
  notes: optionalString(),
  ownerId: idField('Record owner', false),
})

export type ContactFormValues = z.infer<typeof contactSchema>
