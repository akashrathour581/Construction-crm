import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CheckboxField,
  FormRow,
  FormSection,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import { contactSchema, type ContactFormValues } from '@/schemas/directory'
import type { Contact, ContactPayload, ID } from '@/types'
import { applyServerErrors } from '@/utils/forms'

import { useCompanyOptions, useCreateContact, useUpdateContact } from '../hooks/useDirectory'

interface ContactFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact?: Contact | null
  /** Preselects the company when opened from a company detail page. */
  defaultCompanyId?: ID
}

function emptyValues(companyId = ''): ContactFormValues {
  return {
    firstName: '',
    lastName: '',
    company: companyId,
    jobTitle: '',
    email: '',
    phone: '',
    mobile: '',
    isPrimary: false,
    isActive: true,
    notes: '',
    ownerId: '',
  }
}

export function ContactFormDialog({
  open,
  onOpenChange,
  contact,
  defaultCompanyId,
}: ContactFormDialogProps) {
  const createMutation = useCreateContact()
  const updateMutation = useUpdateContact()
  const { data: companyOptions = [] } = useCompanyOptions()
  const { data: userOptions = [] } = useUserOptions()

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: emptyValues(defaultCompanyId),
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      contact
        ? {
            firstName: contact.firstName,
            lastName: contact.lastName,
            company: contact.company,
            jobTitle: contact.jobTitle,
            email: contact.email,
            phone: contact.phone,
            mobile: contact.mobile,
            isPrimary: contact.isPrimary,
            isActive: contact.isActive,
            notes: contact.notes,
            ownerId: contact.owner?.id ?? '',
          }
        : emptyValues(defaultCompanyId),
    )
  }, [open, contact, defaultCompanyId, form])

  const onSubmit = async (values: ContactFormValues) => {
    const payload: ContactPayload = { ...values, ownerId: values.ownerId || null }

    try {
      if (contact) await updateMutation.mutateAsync({ id: contact.id, payload })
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
      title={contact ? 'Edit contact' : 'New contact'}
      description="Contacts belong to one directory company and are shared by the CRM and Bid Follow-up."
      submitLabel={contact ? 'Save changes' : 'Create contact'}
      isPending={createMutation.isPending || updateMutation.isPending}
    >
      <FormSection title="Person">
        <FormRow>
          <TextField control={form.control} name="firstName" label="First name" required />
          <TextField control={form.control} name="lastName" label="Last name" required />
        </FormRow>
        <FormRow>
          <TextField control={form.control} name="jobTitle" label="Job title" />
          <SelectField
            control={form.control}
            name="company"
            label="Company"
            required
            options={companyOptions}
            placeholder="Select a company"
          />
        </FormRow>
      </FormSection>

      <FormSection title="How to reach them">
        <TextField control={form.control} name="email" label="Email" type="email" />
        <FormRow>
          <TextField control={form.control} name="phone" label="Direct line" />
          <TextField control={form.control} name="mobile" label="Mobile" />
        </FormRow>
      </FormSection>

      <FormSection title="Ownership">
        <SelectField
          control={form.control}
          name="ownerId"
          label="Record owner"
          options={userOptions}
          allowEmpty
          emptyLabel="Unassigned"
        />
        <CheckboxField
          control={form.control}
          name="isPrimary"
          label="Primary contact for this company"
          description="Replaces the existing primary contact, if there is one."
        />
        <CheckboxField control={form.control} name="isActive" label="Active" />
        <TextareaField control={form.control} name="notes" label="Notes" />
      </FormSection>
    </FormDialog>
  )
}
