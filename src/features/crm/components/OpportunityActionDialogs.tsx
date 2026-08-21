import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import { SelectField, TextField, TextareaField } from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import {
  changeStatusSchema,
  transferToBiddingSchema,
  type ChangeStatusFormValues,
  type TransferToBiddingFormValues,
} from '@/schemas/crm'
import { CLOSED_OPPORTUNITY_STATUSES, OPPORTUNITY_STATUSES } from '@/types'
import type { Opportunity } from '@/types'
import { applyServerErrors } from '@/utils/forms'

import { useChangeOpportunityStatus, useTransferToBidding } from '../hooks/useCrm'

interface OpportunityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  opportunity: Opportunity
}

/**
 * Status changes are logged, not just saved — the server writes a timeline entry on the
 * same request so the pursuit history stays complete.
 */
export function ChangeStatusDialog({ open, onOpenChange, opportunity }: OpportunityDialogProps) {
  const mutation = useChangeOpportunityStatus()

  const form = useForm<ChangeStatusFormValues>({
    resolver: zodResolver(changeStatusSchema),
    defaultValues: { status: opportunity.status, note: '', outcomeReason: '' },
  })

  const status = form.watch('status')

  useEffect(() => {
    if (!open) return
    form.reset({
      status: opportunity.status,
      note: '',
      outcomeReason: opportunity.outcomeReason,
    })
  }, [open, opportunity, form])

  const onSubmit = async (values: ChangeStatusFormValues) => {
    try {
      await mutation.mutateAsync({
        id: opportunity.id,
        payload: {
          status: values.status,
          note: values.note,
          outcomeReason: values.outcomeReason,
        },
      })
      onOpenChange(false)
    } catch (error) {
      applyServerErrors(form, error)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      onSubmit={onSubmit}
      title="Change status"
      description={opportunity.name}
      submitLabel="Update status"
      isPending={mutation.isPending}
      size="md"
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        Currently
        <StatusBadge status={opportunity.status} />
      </div>

      <SelectField
        control={form.control}
        name="status"
        label="New status"
        required
        options={OPPORTUNITY_STATUSES.map((value) => ({ value, label: value }))}
      />

      {CLOSED_OPPORTUNITY_STATUSES.includes(status) && (
        <TextareaField
          control={form.control}
          name="outcomeReason"
          label="Why?"
          required
          rows={2}
          placeholder="Awarded to the incumbent on price."
        />
      )}

      <TextareaField
        control={form.control}
        name="note"
        label="Note for the timeline"
        rows={2}
        placeholder="Client confirmed the shortlist on today's call."
      />
    </FormDialog>
  )
}

/**
 * Module 7.1 — start a Bid Follow-up project from a pursuit.
 *
 * Only project-level fields cross: name, client, location and bid due date. The estimate
 * and proposal value stay in the CRM (rule 25.12).
 */
export function TransferToBiddingDialog({
  open,
  onOpenChange,
  opportunity,
}: OpportunityDialogProps) {
  const mutation = useTransferToBidding()
  const { data: userOptions = [] } = useUserOptions()

  const form = useForm<TransferToBiddingFormValues>({
    resolver: zodResolver(transferToBiddingSchema),
    defaultValues: { projectNumber: '', preconOwner: '' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({ projectNumber: '', preconOwner: '' })
  }, [open, form])

  const onSubmit = async (values: TransferToBiddingFormValues) => {
    try {
      await mutation.mutateAsync({
        id: opportunity.id,
        payload: {
          projectNumber: values.projectNumber,
          preconOwner: values.preconOwner || null,
        },
      })
      onOpenChange(false)
    } catch (error) {
      applyServerErrors(form, error)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      onSubmit={onSubmit}
      title="Transfer to Bid Follow-up"
      description={opportunity.name}
      submitLabel="Create bidding project"
      isPending={mutation.isPending}
      size="md"
    >
      <div className="rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">What gets copied</p>
        <p className="mt-1">
          Project name, client, location and bid due date. Estimate and proposal values
          stay in the CRM — the bidding module never shows them.
        </p>
      </div>

      <TextField
        control={form.control}
        name="projectNumber"
        label="Project number"
        placeholder="P-2501"
      />

      <SelectField
        control={form.control}
        name="preconOwner"
        label="Preconstruction owner"
        options={userOptions}
        allowEmpty
        emptyLabel="Assign to me"
        description="Who runs subcontractor outreach on this project."
      />
    </FormDialog>
  )
}
