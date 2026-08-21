import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CheckboxField,
  DateField,
  FormRow,
  FormSection,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import { companySchema, type CompanyFormValues } from '@/schemas/directory'
import { BID_PARTY_TYPES, COMPANY_TYPES, RELATIONSHIPS } from '@/types'
import type { Company, CompanyPayload, CompanyType } from '@/types'
import { fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import { useCreateCompany, useTradeOptions, useUpdateCompany } from '../hooks/useDirectory'

interface CompanyFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company?: Company | null
  /** Preselects the type when opened from a filtered list (e.g. Subcontractors). */
  defaultType?: CompanyType
}

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

function emptyValues(defaultType: CompanyType = 'Client'): CompanyFormValues {
  return {
    name: '',
    companyType: defaultType,
    phone: '',
    email: '',
    website: '',
    addressLine1: '',
    city: '',
    state: '',
    postalCode: '',
    relationship: 'Prospect',
    isActive: true,
    ownerId: '',
    tradeIds: [],
    notes: '',
    prequalified: false,
    licenseNumber: '',
    insuranceExpiresOn: '',
  }
}

export function CompanyFormDialog({
  open,
  onOpenChange,
  company,
  defaultType,
}: CompanyFormDialogProps) {
  const createMutation = useCreateCompany()
  const updateMutation = useUpdateCompany()
  const { data: userOptions = [] } = useUserOptions()
  const { data: tradeOptions = [] } = useTradeOptions()

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: emptyValues(defaultType),
  })

  const companyType = form.watch('companyType')
  // Trade and qualification fields only make sense for companies that can be invited to bid.
  const isBidParty = BID_PARTY_TYPES.includes(companyType)

  useEffect(() => {
    if (!open) return
    form.reset(
      company
        ? {
            name: company.name,
            companyType: company.companyType,
            phone: company.phone,
            email: company.email,
            website: company.website,
            addressLine1: company.addressLine1,
            city: company.city,
            state: company.state,
            postalCode: company.postalCode,
            relationship: company.relationship,
            isActive: company.isActive,
            ownerId: company.owner?.id ?? '',
            tradeIds: company.trades.map((trade) => trade.id),
            notes: company.notes,
            prequalified: company.prequalified,
            licenseNumber: company.licenseNumber,
            insuranceExpiresOn: toDateInputValue(company.insuranceExpiresOn),
          }
        : emptyValues(defaultType),
    )
  }, [open, company, defaultType, form])

  const onSubmit = async (values: CompanyFormValues) => {
    const payload: CompanyPayload = {
      ...values,
      ownerId: values.ownerId || null,
      tradeIds: isBidParty ? values.tradeIds : [],
      insuranceExpiresOn: values.insuranceExpiresOn
        ? fromInputValue(values.insuranceExpiresOn).slice(0, 10)
        : null,
    }

    try {
      if (company) await updateMutation.mutateAsync({ id: company.id, payload })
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
      title={company ? 'Edit company' : 'New company'}
      description="One directory for the whole business — clients, owners, architects, subcontractors and suppliers all live here."
      submitLabel={company ? 'Save changes' : 'Create company'}
      isPending={createMutation.isPending || updateMutation.isPending}
    >
      <FormSection title="Company">
        <TextField
          control={form.control}
          name="name"
          label="Company name"
          required
          placeholder="Summit Property Group"
        />
        <FormRow columns={3}>
          <SelectField
            control={form.control}
            name="companyType"
            label="Type"
            required
            options={toOptions(COMPANY_TYPES)}
          />
          <SelectField
            control={form.control}
            name="relationship"
            label="Relationship"
            required
            options={toOptions(RELATIONSHIPS)}
          />
          <SelectField
            control={form.control}
            name="ownerId"
            label="Record owner"
            options={userOptions}
            allowEmpty
            emptyLabel="Unassigned"
          />
        </FormRow>
      </FormSection>

      <FormSection title="Contact details">
        <FormRow>
          <TextField control={form.control} name="phone" label="Main phone" />
          <TextField control={form.control} name="email" label="General email" type="email" />
        </FormRow>
        <TextField control={form.control} name="website" label="Website" />
      </FormSection>

      <FormSection title="Address">
        <TextField control={form.control} name="addressLine1" label="Street address" />
        <FormRow columns={3}>
          <TextField control={form.control} name="city" label="City" />
          <TextField control={form.control} name="state" label="State" />
          <TextField control={form.control} name="postalCode" label="Postal code" />
        </FormRow>
      </FormSection>

      {isBidParty && (
        <FormSection
          title="Trades and qualification"
          description="Used to match this company to bid packages and to gate invitations."
        >
          <SelectField
            control={form.control}
            name="tradeIds.0"
            label="Primary trade"
            options={tradeOptions}
            allowEmpty
            emptyLabel="Not set"
          />
          <FormRow columns={3}>
            <TextField control={form.control} name="licenseNumber" label="Licence number" />
            <DateField
              control={form.control}
              name="insuranceExpiresOn"
              label="Insurance expires"
            />
            <CheckboxField
              control={form.control}
              name="prequalified"
              label="Prequalified"
              description="Financials and safety record reviewed."
            />
          </FormRow>
        </FormSection>
      )}

      <FormSection title="Notes">
        <CheckboxField
          control={form.control}
          name="isActive"
          label="Active"
          description="Inactive companies stay in the directory but drop out of pickers."
        />
        <TextareaField control={form.control} name="notes" label="Notes" />
      </FormSection>
    </FormDialog>
  )
}
