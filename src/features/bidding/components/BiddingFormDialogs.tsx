import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  DateField,
  FormRow,
  FormSection,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import {
  useCompanyOptions,
  useContactOptions,
  useTradeOptions,
} from '@/features/directory/hooks/useDirectory'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import {
  bidderSchema,
  biddingProjectSchema,
  packageSchema,
  type BidderFormValues,
  type BiddingProjectFormValues,
  type PackageFormValues,
} from '@/schemas/bidding'
import { BIDDER_STATUSES, PROJECT_STATUSES } from '@/types'
import type {
  Bidder,
  BidderPayload,
  BiddingProject,
  BiddingProjectPayload,
  ID,
  Package,
  PackagePayload,
} from '@/types'
import { fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import {
  useCreateBidder,
  useCreatePackage,
  useCreateProject,
  usePackageOptions,
  useProjectOptions,
  useUpdateBidder,
  useUpdatePackage,
  useUpdateProject,
} from '../hooks/useBidding'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const toDateOnly = (value: string) => (value ? fromInputValue(value).slice(0, 10) : null)

// ------------------------------------------------------------------- projects
interface ProjectFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project?: BiddingProject | null
}

export function ProjectFormDialog({ open, onOpenChange, project }: ProjectFormDialogProps) {
  const createMutation = useCreateProject()
  const updateMutation = useUpdateProject()
  const { data: clientOptions = [] } = useCompanyOptions()
  const { data: userOptions = [] } = useUserOptions()

  const form = useForm<BiddingProjectFormValues>({
    resolver: zodResolver(biddingProjectSchema),
    defaultValues: {
      name: '',
      projectNumber: '',
      client: '',
      location: '',
      bidDueDate: '',
      status: 'Bidding',
      preconOwnerId: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      project
        ? {
            name: project.name,
            projectNumber: project.projectNumber,
            client: project.client ?? '',
            location: project.location,
            bidDueDate: toDateInputValue(project.bidDueDate),
            status: project.status,
            preconOwnerId: project.preconOwner?.id ?? '',
            notes: project.notes,
          }
        : {
            name: '',
            projectNumber: '',
            client: '',
            location: '',
            bidDueDate: '',
            status: 'Bidding',
            preconOwnerId: '',
            notes: '',
          },
    )
  }, [open, project, form])

  const onSubmit = async (values: BiddingProjectFormValues) => {
    const payload: BiddingProjectPayload = {
      ...values,
      client: values.client || null,
      bidDueDate: toDateOnly(values.bidDueDate),
      preconOwnerId: values.preconOwnerId || null,
    }

    try {
      if (project) await updateMutation.mutateAsync({ id: project.id, payload })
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
      title={project ? 'Edit project' : 'New bidding project'}
      description="A job being bid. Packages and bidders hang off it."
      submitLabel={project ? 'Save changes' : 'Create project'}
      isPending={createMutation.isPending || updateMutation.isPending}
    >
      <FormSection title="Project">
        <TextField control={form.control} name="name" label="Project name" required />
        <FormRow columns={3}>
          <TextField control={form.control} name="projectNumber" label="Project number" />
          <SelectField
            control={form.control}
            name="status"
            label="Status"
            required
            options={toOptions(PROJECT_STATUSES)}
          />
          <DateField control={form.control} name="bidDueDate" label="Bid due" />
        </FormRow>
        <FormRow>
          <SelectField
            control={form.control}
            name="client"
            label="Client"
            options={clientOptions}
            allowEmpty
            emptyLabel="Not set"
          />
          <SelectField
            control={form.control}
            name="preconOwnerId"
            label="Preconstruction owner"
            options={userOptions}
            allowEmpty
            emptyLabel="Unassigned"
          />
        </FormRow>
        <TextField control={form.control} name="location" label="Location" />
        <TextareaField control={form.control} name="notes" label="Notes" rows={3} />
      </FormSection>
    </FormDialog>
  )
}

// ------------------------------------------------------------------- packages
interface PackageFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  packageRecord?: Package | null
  defaultProjectId?: ID
}

export function PackageFormDialog({
  open,
  onOpenChange,
  packageRecord,
  defaultProjectId,
}: PackageFormDialogProps) {
  const createMutation = useCreatePackage()
  const updateMutation = useUpdatePackage()
  const { data: projectOptions = [] } = useProjectOptions()
  const { data: tradeOptions = [] } = useTradeOptions()

  const form = useForm<PackageFormValues>({
    resolver: zodResolver(packageSchema),
    defaultValues: {
      project: defaultProjectId ?? '',
      name: '',
      trade: '',
      scopeNotes: '',
      dueDate: '',
    },
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      packageRecord
        ? {
            project: packageRecord.project,
            name: packageRecord.name,
            trade: packageRecord.trade ?? '',
            scopeNotes: packageRecord.scopeNotes,
            dueDate: toDateInputValue(packageRecord.dueDate),
          }
        : { project: defaultProjectId ?? '', name: '', trade: '', scopeNotes: '', dueDate: '' },
    )
  }, [open, packageRecord, defaultProjectId, form])

  const onSubmit = async (values: PackageFormValues) => {
    const payload: PackagePayload = {
      ...values,
      trade: values.trade || null,
      dueDate: toDateOnly(values.dueDate),
    }

    try {
      if (packageRecord) await updateMutation.mutateAsync({ id: packageRecord.id, payload })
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
      title={packageRecord ? 'Edit package' : 'New package'}
      description="A trade scope subcontractors are invited to quote."
      submitLabel={packageRecord ? 'Save changes' : 'Create package'}
      isPending={createMutation.isPending || updateMutation.isPending}
      size="md"
    >
      <SelectField
        control={form.control}
        name="project"
        label="Project"
        required
        options={projectOptions}
        disabled={Boolean(defaultProjectId)}
      />
      <FormRow>
        <TextField
          control={form.control}
          name="name"
          label="Package name"
          required
          placeholder="Electrical"
        />
        <SelectField
          control={form.control}
          name="trade"
          label="Trade"
          options={tradeOptions}
          allowEmpty
          emptyLabel="Not set"
        />
      </FormRow>
      <DateField control={form.control} name="dueDate" label="Package due date" />
      <TextareaField control={form.control} name="scopeNotes" label="Scope notes" rows={3} />
    </FormDialog>
  )
}

// -------------------------------------------------------------------- bidders
interface BidderFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bidder?: Bidder | null
  defaultProjectId?: ID
  defaultPackageId?: ID
}

export function BidderFormDialog({
  open,
  onOpenChange,
  bidder,
  defaultProjectId,
  defaultPackageId,
}: BidderFormDialogProps) {
  const createMutation = useCreateBidder()
  const updateMutation = useUpdateBidder()
  const { data: projectOptions = [] } = useProjectOptions()
  const { data: userOptions = [] } = useUserOptions()
  // Only bid parties can be invited to quote, so the picker is filtered to them.
  const { data: subOptions = [] } = useCompanyOptions('Subcontractor')

  const form = useForm<BidderFormValues>({
    resolver: zodResolver(bidderSchema),
    defaultValues: {
      package: defaultPackageId ?? '',
      company: '',
      contact: '',
      status: 'Not contacted',
      ownerId: '',
      expectedBidDate: '',
      notes: '',
    },
  })

  const companyId = form.watch('company')
  const { data: contactOptions = [] } = useContactOptions(companyId || undefined)
  const { data: packageOptions = [] } = usePackageOptions(
    bidder ? undefined : (defaultProjectId ?? undefined),
  )

  useEffect(() => {
    if (!open) return
    form.reset(
      bidder
        ? {
            package: bidder.package,
            company: bidder.company,
            contact: bidder.contact ?? '',
            status: bidder.status,
            ownerId: bidder.owner?.id ?? '',
            expectedBidDate: toDateInputValue(bidder.expectedBidDate),
            notes: bidder.notes,
          }
        : {
            package: defaultPackageId ?? '',
            company: '',
            contact: '',
            status: 'Not contacted',
            ownerId: '',
            expectedBidDate: '',
            notes: '',
          },
    )
  }, [open, bidder, defaultPackageId, form])

  const onSubmit = async (values: BidderFormValues) => {
    const payload: BidderPayload = {
      package: values.package,
      company: values.company,
      contact: values.contact || null,
      status: values.status,
      ownerId: values.ownerId || null,
      expectedBidDate: toDateOnly(values.expectedBidDate),
      notes: values.notes,
    }

    try {
      if (bidder) await updateMutation.mutateAsync({ id: bidder.id, payload })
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
      title={bidder ? 'Edit bidder' : 'Invite subcontractor'}
      description="One subcontractor invited to quote one package."
      submitLabel={bidder ? 'Save changes' : 'Add bidder'}
      isPending={createMutation.isPending || updateMutation.isPending}
      size="md"
    >
      {!defaultPackageId && !bidder && (
        <SelectField
          control={form.control}
          name="package"
          label="Package"
          required
          options={packageOptions.length > 0 ? packageOptions : projectOptions}
          placeholder="Select a package"
        />
      )}

      <FormRow>
        <SelectField
          control={form.control}
          name="company"
          label="Subcontractor"
          required
          options={subOptions}
          placeholder="Select a company"
        />
        <SelectField
          control={form.control}
          name="contact"
          label="Contact"
          options={contactOptions}
          allowEmpty
          emptyLabel="No named contact"
          placeholder={companyId ? 'Select a contact' : 'Choose a company first'}
        />
      </FormRow>

      <FormRow columns={3}>
        <SelectField
          control={form.control}
          name="status"
          label="Status"
          required
          options={toOptions(BIDDER_STATUSES)}
        />
        <SelectField
          control={form.control}
          name="ownerId"
          label="Owner"
          options={userOptions}
          allowEmpty
          emptyLabel="Unassigned"
        />
        <DateField control={form.control} name="expectedBidDate" label="Expected bid" />
      </FormRow>

      <TextareaField control={form.control} name="notes" label="Notes" rows={3} />
    </FormDialog>
  )
}
