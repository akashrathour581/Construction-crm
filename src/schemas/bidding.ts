import { z } from 'zod'

import {
  BIDDER_ACTIVITY_TYPES,
  BIDDER_OUTCOMES,
  BIDDER_STATUSES,
  PROJECT_STATUSES,
} from '@/types'

import { currencyField, dateField, idField, optionalString, requiredString } from './common'

export const biddingProjectSchema = z.object({
  name: requiredString('Project name'),
  projectNumber: optionalString(40),
  client: idField('Client', false),
  location: optionalString(200),
  bidDueDate: dateField('Bid due date', false),
  status: z.enum(PROJECT_STATUSES),
  preconOwnerId: idField('Preconstruction owner', false),
  notes: optionalString(),
})

export type BiddingProjectFormValues = z.infer<typeof biddingProjectSchema>

export const packageSchema = z.object({
  project: idField('Project'),
  name: requiredString('Package name', 150),
  trade: idField('Trade', false),
  scopeNotes: optionalString(),
  dueDate: dateField('Due date', false),
})

export type PackageFormValues = z.infer<typeof packageSchema>

export const bidderSchema = z.object({
  package: idField('Package'),
  company: idField('Subcontractor'),
  contact: idField('Contact', false),
  status: z.enum(BIDDER_STATUSES),
  ownerId: idField('Owner', false),
  expectedBidDate: dateField('Expected bid date', false),
  notes: optionalString(),
})

export type BidderFormValues = z.infer<typeof bidderSchema>

/**
 * Logging an outreach attempt. The server derives the suggested status from the outcome;
 * `applySuggestedStatus` lets the coordinator decline it, and `status` overrides it.
 */
export const logActivitySchema = z.object({
  activityType: z.enum(BIDDER_ACTIVITY_TYPES),
  outcome: z.union([z.enum(BIDDER_OUTCOMES), z.literal('')]),
  notes: optionalString(2000),
  applySuggestedStatus: z.boolean(),
  status: z.union([z.enum(BIDDER_STATUSES), z.literal('')]),
  scheduleNext: z.boolean(),
  nextFollowUpDate: dateField('Next follow-up date', false),
  nextFollowUpTime: z.string().trim(),
})

export type LogActivityFormValues = z.infer<typeof logActivitySchema>

export const markBidExpectedSchema = z.object({
  expectedBidDate: dateField('Expected bid date', false),
  notes: optionalString(500),
})

export type MarkBidExpectedFormValues = z.infer<typeof markBidExpectedSchema>

export const markBidReceivedSchema = z.object({
  bidAmount: currencyField('Bid amount', { min: 0 }).nullable(),
  notes: optionalString(500),
})

export type MarkBidReceivedFormValues = z.infer<typeof markBidReceivedSchema>

export const declineBidderSchema = z.object({
  // Required by business rule 25.6 — the server rejects a decline without one.
  declineReason: idField('Decline reason'),
  declineNotes: optionalString(255),
})

export type DeclineBidderFormValues = z.infer<typeof declineBidderSchema>
