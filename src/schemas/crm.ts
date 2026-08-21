import { z } from 'zod'

import {
  CLOSED_OPPORTUNITY_STATUSES,
  INTERACTION_TYPES,
  OPPORTUNITY_STATUSES,
  PRIORITIES,
  PROPOSAL_OUTCOMES,
  TASK_STATUSES,
  TASK_TYPES,
} from '@/types'

import { currencyField, dateField, idField, optionalString, requiredString } from './common'

// ---------------------------------------------------------------- opportunities
export const opportunitySchema = z
  .object({
    name: requiredString('Opportunity name'),
    company: idField('Company'),
    primaryContact: idField('Primary contact', false),
    status: z.enum(OPPORTUNITY_STATUSES),
    priority: z.enum(PRIORITIES),
    estimatedValue: currencyField('Estimated value').nullable(),
    proposalValue: currencyField('Proposal value').nullable(),
    bidDueDate: dateField('Bid due date', false),
    location: optionalString(200),
    assignedToId: idField('Assigned to', false),
    estimatorId: idField('Estimator', false),
    notes: optionalString(),
    outcomeReason: optionalString(255),
  })
  // Mirrors the server rule: a closed pursuit has to say why.
  .refine(
    (values) =>
      !CLOSED_OPPORTUNITY_STATUSES.includes(values.status) ||
      values.outcomeReason.trim().length > 0,
    { message: 'Record why the pursuit was won, lost or no-bid.', path: ['outcomeReason'] },
  )

export type OpportunityFormValues = z.infer<typeof opportunitySchema>

export const changeStatusSchema = z
  .object({
    status: z.enum(OPPORTUNITY_STATUSES),
    note: optionalString(500),
    outcomeReason: optionalString(255),
  })
  .refine(
    (values) =>
      !CLOSED_OPPORTUNITY_STATUSES.includes(values.status) ||
      values.outcomeReason.trim().length > 0,
    { message: 'Record why the pursuit was won, lost or no-bid.', path: ['outcomeReason'] },
  )

export type ChangeStatusFormValues = z.infer<typeof changeStatusSchema>

export const transferToBiddingSchema = z.object({
  projectNumber: optionalString(40),
  preconOwner: idField('Preconstruction owner', false),
})

export type TransferToBiddingFormValues = z.infer<typeof transferToBiddingSchema>

// ----------------------------------------------------------------- interactions
export const interactionSchema = z
  .object({
    interactionType: z.enum(INTERACTION_TYPES),
    subject: z.string().trim().max(200),
    notes: optionalString(4000),
    occurredAt: z.string().trim().min(1, 'Date and time are required.'),
  })
  .refine(
    (values) => values.interactionType === 'Internal Note' || values.subject.trim().length > 0,
    { message: 'Subject is required.', path: ['subject'] },
  )
  .refine(
    (values) => values.interactionType !== 'Internal Note' || values.notes.trim().length > 0,
    { message: 'Write the note before saving.', path: ['notes'] },
  )

export type InteractionFormValues = z.infer<typeof interactionSchema>

// ------------------------------------------------------------------------ tasks
export const taskSchema = z.object({
  title: requiredString('Title'),
  description: optionalString(2000),
  taskType: z.enum(TASK_TYPES),
  assignedToId: idField('Assigned to'),
  dueDate: dateField('Due date'),
  dueTime: z.string().trim(),
  priority: z.enum(PRIORITIES),
  status: z.enum(TASK_STATUSES),
})

export type TaskFormValues = z.infer<typeof taskSchema>

export const completeTaskSchema = z
  .object({
    outcome: optionalString(1000),
    scheduleNext: z.boolean(),
    nextDueDate: dateField('Next follow-up date', false),
    nextTitle: optionalString(200),
  })
  .refine((values) => !values.scheduleNext || values.nextDueDate.trim().length > 0, {
    message: 'Choose a date for the next follow-up.',
    path: ['nextDueDate'],
  })

export type CompleteTaskFormValues = z.infer<typeof completeTaskSchema>

export const rescheduleTaskSchema = z.object({
  dueDate: dateField('New due date'),
  dueTime: z.string().trim(),
})

export type RescheduleTaskFormValues = z.infer<typeof rescheduleTaskSchema>

// -------------------------------------------------------------------- proposals
export const proposalSchema = z.object({
  opportunity: idField('Opportunity'),
  amount: currencyField('Amount', { min: 1 }),
  sentDate: dateField('Sent date'),
  outcome: z.enum(PROPOSAL_OUTCOMES),
  decidedOn: dateField('Decided on', false),
  notes: optionalString(),
})

export type ProposalFormValues = z.infer<typeof proposalSchema>
