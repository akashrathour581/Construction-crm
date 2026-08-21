import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Lightbulb } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CheckboxField,
  CurrencyField,
  DateField,
  FormRow,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  declineBidderSchema,
  logActivitySchema,
  markBidExpectedSchema,
  markBidReceivedSchema,
  type DeclineBidderFormValues,
  type LogActivityFormValues,
  type MarkBidExpectedFormValues,
  type MarkBidReceivedFormValues,
} from '@/schemas/bidding'
import { useCanViewFinancials } from '@/store/hooks'
import {
  BIDDER_ACTIVITY_TYPES,
  BIDDER_OUTCOMES,
  MANUAL_BIDDER_STATUSES,
  OUTCOME_STATUS_HINTS,
} from '@/types'
import type { Bidder, BidderOutcome } from '@/types'
import { fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import {
  useDeclineBidder,
  useDeclineReasonOptions,
  useLogBidderActivity,
  useMarkBidExpected,
  useMarkBidReceived,
} from '../hooks/useBidding'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const toDateOnly = (value: string) => (value ? fromInputValue(value).slice(0, 10) : null)

interface BidderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bidder: Bidder
}

/**
 * Log an outreach attempt (Module 9) and apply the status the outcome implies (Module 8).
 *
 * The suggestion is previewed here from the same table the server uses, and the
 * coordinator can accept it, override it, or decline it entirely.
 */
export function LogBidderActivityDialog({ open, onOpenChange, bidder }: BidderDialogProps) {
  const mutation = useLogBidderActivity()

  const form = useForm<LogActivityFormValues>({
    resolver: zodResolver(logActivitySchema),
    defaultValues: {
      activityType: 'Phone Call',
      outcome: '',
      notes: '',
      applySuggestedStatus: true,
      status: '',
      scheduleNext: false,
      nextFollowUpDate: '',
      nextFollowUpTime: '',
    },
  })

  const outcome = form.watch('outcome') as BidderOutcome | ''
  const applySuggested = form.watch('applySuggestedStatus')
  const scheduleNext = form.watch('scheduleNext')
  const suggested = outcome ? OUTCOME_STATUS_HINTS[outcome] : undefined

  useEffect(() => {
    if (!open) return
    const inThreeDays = new Date()
    inThreeDays.setDate(inThreeDays.getDate() + 3)
    form.reset({
      activityType: 'Phone Call',
      outcome: '',
      notes: '',
      applySuggestedStatus: true,
      status: '',
      scheduleNext: false,
      nextFollowUpDate: toDateInputValue(inThreeDays),
      nextFollowUpTime: '',
    })
  }, [open, form])

  const onSubmit = async (values: LogActivityFormValues) => {
    try {
      await mutation.mutateAsync({
        id: bidder.id,
        payload: {
          activityType: values.activityType,
          outcome: values.outcome || undefined,
          notes: values.notes,
          applySuggestedStatus: values.applySuggestedStatus,
          status: values.status || undefined,
          nextFollowUpDate: values.scheduleNext ? toDateOnly(values.nextFollowUpDate) : null,
          nextFollowUpTime: values.scheduleNext ? values.nextFollowUpTime || null : null,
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
      title="Log outreach"
      description={`${bidder.companyName} — ${bidder.packageName}`}
      submitLabel="Log activity"
      isPending={mutation.isPending}
      size="md"
    >
      <FormRow>
        <SelectField
          control={form.control}
          name="activityType"
          label="What did you do"
          required
          options={toOptions(BIDDER_ACTIVITY_TYPES)}
        />
        <SelectField
          control={form.control}
          name="outcome"
          label="Outcome"
          options={toOptions(BIDDER_OUTCOMES)}
          allowEmpty
          emptyLabel="Not recorded"
        />
      </FormRow>

      {suggested && (
        <div className="rounded-md border border-info/25 bg-info/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium">
            <Lightbulb className="size-3.5 text-info" aria-hidden="true" />
            Suggested status
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <StatusBadge status={bidder.status} />
            <ArrowRight className="size-3" aria-hidden="true" />
            <StatusBadge status={suggested} />
          </p>
          <div className="mt-2.5">
            <CheckboxField
              control={form.control}
              name="applySuggestedStatus"
              label="Apply this status"
              description="Untick to leave the status alone, or set a different one below."
            />
          </div>
        </div>
      )}

      {(!applySuggested || !suggested) && (
        <SelectField
          control={form.control}
          name="status"
          label="Set status instead"
          options={toOptions(MANUAL_BIDDER_STATUSES)}
          allowEmpty
          emptyLabel="Leave unchanged"
          description="Bid received and Declined have their own actions so the extra detail is captured."
        />
      )}

      <TextareaField
        control={form.control}
        name="notes"
        label="Notes"
        rows={3}
        placeholder="Spoke with Maria — she is pricing it and will confirm Thursday."
      />

      <CheckboxField
        control={form.control}
        name="scheduleNext"
        label="Schedule the next follow-up"
        description="Puts this bidder back in the call queue on that date."
      />

      {scheduleNext && (
        <FormRow>
          <DateField
            control={form.control}
            name="nextFollowUpDate"
            label="Next follow-up"
            required
          />
          <TextField
            control={form.control}
            name="nextFollowUpTime"
            label="Time (optional)"
            type="time"
          />
        </FormRow>
      )}
    </FormDialog>
  )
}

/** Module 11 — the sub has said they will bid. */
export function MarkBidExpectedDialog({ open, onOpenChange, bidder }: BidderDialogProps) {
  const mutation = useMarkBidExpected()

  const form = useForm<MarkBidExpectedFormValues>({
    resolver: zodResolver(markBidExpectedSchema),
    defaultValues: { expectedBidDate: '', notes: '' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({
      expectedBidDate: toDateInputValue(bidder.expectedBidDate),
      notes: '',
    })
  }, [open, bidder, form])

  const onSubmit = async (values: MarkBidExpectedFormValues) => {
    try {
      await mutation.mutateAsync({
        id: bidder.id,
        payload: {
          expectedBidDate: toDateOnly(values.expectedBidDate),
          notes: values.notes,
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
      title="Mark bid expected"
      description={`${bidder.companyName} — ${bidder.packageName}`}
      submitLabel="Mark expected"
      isPending={mutation.isPending}
      size="md"
    >
      <DateField
        control={form.control}
        name="expectedBidDate"
        label="Expected bid date"
        description="You will be nudged if the date passes without a bid."
      />
      <TextareaField control={form.control} name="notes" label="Notes" rows={2} />
    </FormDialog>
  )
}

/** Module 12 — records the bid and closes the open chase tasks. */
export function MarkBidReceivedDialog({ open, onOpenChange, bidder }: BidderDialogProps) {
  const mutation = useMarkBidReceived()
  const canSeeMoney = useCanViewFinancials()

  const form = useForm<MarkBidReceivedFormValues>({
    resolver: zodResolver(markBidReceivedSchema),
    defaultValues: { bidAmount: null, notes: '' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({ bidAmount: null, notes: '' })
  }, [open, form])

  const onSubmit = async (values: MarkBidReceivedFormValues) => {
    try {
      await mutation.mutateAsync({
        id: bidder.id,
        payload: {
          bidAmount: canSeeMoney ? values.bidAmount : undefined,
          notes: values.notes,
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
      title="Record bid received"
      description={`${bidder.companyName} — ${bidder.packageName}`}
      submitLabel="Record bid"
      isPending={mutation.isPending}
      size="md"
    >
      <p className="rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        Recording the bid sets the status to <span className="font-medium">Bid received</span> and
        closes any open follow-ups for this bidder. The full outreach history is kept.
      </p>

      {canSeeMoney && (
        <CurrencyField control={form.control} name="bidAmount" label="Bid amount" />
      )}

      <TextareaField
        control={form.control}
        name="notes"
        label="Notes"
        rows={3}
        placeholder="Qualifications, exclusions or alternates offered with the bid."
      />
    </FormDialog>
  )
}

/** Module 13 — a decline must carry a reason and settles the chase. */
export function DeclineBidderDialog({ open, onOpenChange, bidder }: BidderDialogProps) {
  const mutation = useDeclineBidder()
  const { data: reasonOptions = [] } = useDeclineReasonOptions()

  const form = useForm<DeclineBidderFormValues>({
    resolver: zodResolver(declineBidderSchema),
    defaultValues: { declineReason: '', declineNotes: '' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({ declineReason: '', declineNotes: '' })
  }, [open, form])

  const onSubmit = async (values: DeclineBidderFormValues) => {
    try {
      await mutation.mutateAsync({
        id: bidder.id,
        payload: {
          declineReason: values.declineReason,
          declineNotes: values.declineNotes,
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
      title="Record decline"
      description={`${bidder.companyName} — ${bidder.packageName}`}
      submitLabel="Record decline"
      isPending={mutation.isPending}
      size="md"
    >
      <SelectField
        control={form.control}
        name="declineReason"
        label="Why are they not bidding?"
        required
        options={reasonOptions}
        placeholder="Select a reason"
        description="Required — the decline breakdown report is built from these."
      />
      <TextareaField
        control={form.control}
        name="declineNotes"
        label="Notes"
        rows={2}
        placeholder="Booked through Q3; asked to be invited again next quarter."
      />
    </FormDialog>
  )
}
