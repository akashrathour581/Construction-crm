import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CurrencyField,
  DateField,
  FormRow,
  SelectField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { proposalSchema, type ProposalFormValues } from '@/schemas/crm'
import { PROPOSAL_OUTCOMES } from '@/types'
import type { ID, Proposal, ProposalPayload } from '@/types'
import { fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import { useCreateProposal, useOpportunityOptions, useUpdateProposal } from '../hooks/useCrm'

interface ProposalFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  proposal?: Proposal | null
  /** Preselects the pursuit when opened from an opportunity page. */
  defaultOpportunityId?: ID
}

function emptyValues(opportunityId = ''): ProposalFormValues {
  return {
    opportunity: opportunityId,
    amount: 0,
    sentDate: toDateInputValue(new Date()),
    outcome: 'Pending',
    decidedOn: '',
    notes: '',
  }
}

export function ProposalFormDialog({
  open,
  onOpenChange,
  proposal,
  defaultOpportunityId,
}: ProposalFormDialogProps) {
  const createMutation = useCreateProposal()
  const updateMutation = useUpdateProposal()
  const { data: opportunityOptions = [] } = useOpportunityOptions()

  const form = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalSchema),
    defaultValues: emptyValues(defaultOpportunityId),
  })

  const outcome = form.watch('outcome')

  useEffect(() => {
    if (!open) return
    form.reset(
      proposal
        ? {
            opportunity: proposal.opportunity,
            amount: proposal.amount ? Number(proposal.amount) : 0,
            sentDate: toDateInputValue(proposal.sentDate),
            outcome: proposal.outcome,
            decidedOn: toDateInputValue(proposal.decidedOn),
            notes: proposal.notes,
          }
        : emptyValues(defaultOpportunityId),
    )
  }, [open, proposal, defaultOpportunityId, form])

  const onSubmit = async (values: ProposalFormValues) => {
    const payload: ProposalPayload = {
      opportunity: values.opportunity,
      amount: values.amount,
      sentDate: fromInputValue(values.sentDate).slice(0, 10),
      outcome: values.outcome,
      decidedOn: values.decidedOn ? fromInputValue(values.decidedOn).slice(0, 10) : null,
      notes: values.notes,
    }

    try {
      if (proposal) await updateMutation.mutateAsync({ id: proposal.id, payload })
      else await createMutation.mutateAsync(payload)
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
      title={proposal ? 'Edit proposal' : 'Record proposal'}
      description="Recording a proposal also logs it on the opportunity timeline."
      submitLabel={proposal ? 'Save changes' : 'Record proposal'}
      isPending={createMutation.isPending || updateMutation.isPending}
      size="md"
    >
      <SelectField
        control={form.control}
        name="opportunity"
        label="Opportunity"
        required
        options={opportunityOptions}
        placeholder="Select a pursuit"
      />

      <FormRow>
        <CurrencyField control={form.control} name="amount" label="Amount" required />
        <DateField control={form.control} name="sentDate" label="Sent on" required />
      </FormRow>

      <FormRow>
        <SelectField
          control={form.control}
          name="outcome"
          label="Outcome"
          required
          options={PROPOSAL_OUTCOMES.map((value) => ({ value, label: value }))}
        />
        {outcome !== 'Pending' && (
          <DateField control={form.control} name="decidedOn" label="Decided on" />
        )}
      </FormRow>

      <TextareaField control={form.control} name="notes" label="Notes" rows={3} />
    </FormDialog>
  )
}
