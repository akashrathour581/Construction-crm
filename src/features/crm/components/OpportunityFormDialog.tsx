import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CurrencyField,
  DateField,
  FormRow,
  FormSection,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { useCompanyOptions, useContactOptions } from '@/features/directory/hooks/useDirectory'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import { opportunitySchema, type OpportunityFormValues } from '@/schemas/crm'
import { useCanViewFinancials } from '@/store/hooks'
import { CLOSED_OPPORTUNITY_STATUSES, OPPORTUNITY_STATUSES, PRIORITIES } from '@/types'
import type { Opportunity, OpportunityPayload } from '@/types'
import { fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import { useCreateOpportunity, useUpdateOpportunity } from '../hooks/useCrm'

interface OpportunityFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  opportunity?: Opportunity | null
}

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

function emptyValues(): OpportunityFormValues {
  return {
    name: '',
    company: '',
    primaryContact: '',
    status: 'New Lead',
    priority: 'Medium',
    estimatedValue: null,
    proposalValue: null,
    bidDueDate: '',
    location: '',
    assignedToId: '',
    estimatorId: '',
    notes: '',
    outcomeReason: '',
  }
}

export function OpportunityFormDialog({
  open,
  onOpenChange,
  opportunity,
}: OpportunityFormDialogProps) {
  const createMutation = useCreateOpportunity()
  const updateMutation = useUpdateOpportunity()
  const { data: companyOptions = [] } = useCompanyOptions()
  const { data: userOptions = [] } = useUserOptions()
  const canSeeMoney = useCanViewFinancials()

  const form = useForm<OpportunityFormValues>({
    resolver: zodResolver(opportunitySchema),
    defaultValues: emptyValues(),
  })

  const companyId = form.watch('company')
  const status = form.watch('status')
  // Contacts are scoped to the selected company so the picker stays short and correct.
  const { data: contactOptions = [] } = useContactOptions(companyId || undefined)

  useEffect(() => {
    if (!open) return
    form.reset(
      opportunity
        ? {
            name: opportunity.name,
            company: opportunity.company,
            primaryContact: opportunity.primaryContact ?? '',
            status: opportunity.status,
            priority: opportunity.priority,
            estimatedValue: opportunity.estimatedValue ? Number(opportunity.estimatedValue) : null,
            proposalValue: opportunity.proposalValue ? Number(opportunity.proposalValue) : null,
            bidDueDate: toDateInputValue(opportunity.bidDueDate),
            location: opportunity.location,
            assignedToId: opportunity.assignedTo?.id ?? '',
            estimatorId: opportunity.estimator?.id ?? '',
            notes: opportunity.notes,
            outcomeReason: opportunity.outcomeReason,
          }
        : emptyValues(),
    )
  }, [open, opportunity, form])

  const onSubmit = async (values: OpportunityFormValues) => {
    const payload: OpportunityPayload = {
      name: values.name,
      company: values.company,
      primaryContact: values.primaryContact || null,
      status: values.status,
      priority: values.priority,
      bidDueDate: values.bidDueDate ? fromInputValue(values.bidDueDate).slice(0, 10) : null,
      location: values.location,
      assignedToId: values.assignedToId || null,
      estimatorId: values.estimatorId || null,
      notes: values.notes,
      outcomeReason: values.outcomeReason,
    }

    // Never send money fields a user is not permitted to see — a blank submit would
    // otherwise wipe the stored value.
    if (canSeeMoney) {
      payload.estimatedValue = values.estimatedValue
      payload.proposalValue = values.proposalValue
    }

    try {
      if (opportunity) await updateMutation.mutateAsync({ id: opportunity.id, payload })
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
      title={opportunity ? 'Edit opportunity' : 'New opportunity'}
      description="A pursuit in the bid log — from first lead through to award."
      submitLabel={opportunity ? 'Save changes' : 'Create opportunity'}
      isPending={createMutation.isPending || updateMutation.isPending}
    >
      <FormSection title="Pursuit">
        <TextField
          control={form.control}
          name="name"
          label="Opportunity name"
          required
          placeholder="Riverside Medical Center"
        />
        <FormRow>
          <SelectField
            control={form.control}
            name="company"
            label="Company"
            required
            options={companyOptions}
            placeholder="Select a company"
          />
          <SelectField
            control={form.control}
            name="primaryContact"
            label="Primary contact"
            options={contactOptions}
            allowEmpty
            emptyLabel="Not identified"
            placeholder={companyId ? 'Select a contact' : 'Choose a company first'}
          />
        </FormRow>
      </FormSection>

      <FormSection title="Status and ownership">
        <FormRow columns={3}>
          <SelectField
            control={form.control}
            name="status"
            label="Status"
            required
            options={toOptions(OPPORTUNITY_STATUSES)}
          />
          <SelectField
            control={form.control}
            name="priority"
            label="Priority"
            required
            options={toOptions(PRIORITIES)}
          />
          <DateField control={form.control} name="bidDueDate" label="Bid due" />
        </FormRow>
        <FormRow>
          <SelectField
            control={form.control}
            name="assignedToId"
            label="Assigned to"
            options={userOptions}
            allowEmpty
            emptyLabel="Unassigned"
          />
          <SelectField
            control={form.control}
            name="estimatorId"
            label="Estimator"
            options={userOptions}
            allowEmpty
            emptyLabel="Not assigned"
          />
        </FormRow>
      </FormSection>

      {canSeeMoney && (
        <FormSection title="Values">
          <FormRow>
            <CurrencyField
              control={form.control}
              name="estimatedValue"
              label="Estimated value"
            />
            <CurrencyField control={form.control} name="proposalValue" label="Proposal value" />
          </FormRow>
        </FormSection>
      )}

      <FormSection title="Context">
        <TextField
          control={form.control}
          name="location"
          label="Location"
          placeholder="San Francisco, CA"
        />
        <TextareaField control={form.control} name="notes" label="Notes" />
        {CLOSED_OPPORTUNITY_STATUSES.includes(status) && (
          <TextareaField
            control={form.control}
            name="outcomeReason"
            label="Outcome reason"
            required
            rows={2}
            placeholder="Awarded to the incumbent on price."
          />
        )}
      </FormSection>
    </FormDialog>
  )
}
