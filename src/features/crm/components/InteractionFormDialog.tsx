import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import { DateField, TextField, TextareaField } from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { cn } from '@/lib/utils'
import { interactionSchema, type InteractionFormValues } from '@/schemas/crm'
import { LOGGABLE_INTERACTION_TYPES } from '@/types'
import type { ID, Interaction, InteractionPayload, InteractionType } from '@/types'
import { fromInputValue, toDateTimeInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import { useLogInteraction, useUpdateInteraction } from '../hooks/useCrm'

/** Which records the new interaction attaches to. Prefilled from the page it opened on. */
export interface InteractionLinks {
  company?: ID | null
  contact?: ID | null
  opportunity?: ID | null
  bidder?: ID | null
}

interface InteractionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  links: InteractionLinks
  /** Shown in the subtitle so the user knows what they are logging against. */
  contextLabel?: string
  interaction?: Interaction | null
}

function emptyValues(): InteractionFormValues {
  return {
    interactionType: 'Phone Call',
    subject: '',
    notes: '',
    occurredAt: toDateTimeInputValue(new Date()),
  }
}

export function InteractionFormDialog({
  open,
  onOpenChange,
  links,
  contextLabel,
  interaction,
}: InteractionFormDialogProps) {
  const createMutation = useLogInteraction()
  const updateMutation = useUpdateInteraction()

  const form = useForm<InteractionFormValues>({
    resolver: zodResolver(interactionSchema),
    defaultValues: emptyValues(),
  })

  // Reload defaults each time it opens so a cancelled edit never leaks into the next one.
  useEffect(() => {
    if (!open) return
    form.reset(
      interaction
        ? {
            interactionType: interaction.interactionType,
            subject: interaction.subject,
            notes: interaction.notes,
            occurredAt: toDateTimeInputValue(interaction.occurredAt),
          }
        : emptyValues(),
    )
  }, [open, interaction, form])

  const interactionType = form.watch('interactionType')
  const isNote = interactionType === 'Internal Note'

  const onSubmit = async (values: InteractionFormValues) => {
    const payload: InteractionPayload = {
      interactionType: values.interactionType,
      // A note has no subject field; derive a readable one so lists stay scannable.
      subject: values.subject.trim() || values.notes.trim().slice(0, 60),
      notes: values.notes,
      occurredAt: fromInputValue(values.occurredAt),
      ...links,
    }

    try {
      if (interaction) await updateMutation.mutateAsync({ id: interaction.id, payload })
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
      title={interaction ? 'Edit interaction' : 'Log interaction'}
      description={contextLabel ?? 'Record what happened against this record.'}
      submitLabel={interaction ? 'Save changes' : 'Log interaction'}
      isPending={createMutation.isPending || updateMutation.isPending}
    >
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium">Interaction type</legend>
        <div className="flex flex-wrap gap-1.5">
          {LOGGABLE_INTERACTION_TYPES.map((option: InteractionType) => {
            const isActive = interactionType === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={isActive}
                onClick={() => form.setValue('interactionType', option, { shouldDirty: true })}
                className={cn(
                  'rounded-md border px-2.5 py-1.5 text-xs transition-colors',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  isActive
                    ? 'border-primary bg-accent font-medium text-accent-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {option}
              </button>
            )
          })}
        </div>
      </fieldset>

      {!isNote && (
        <TextField
          control={form.control}
          name="subject"
          label="Subject"
          required
          placeholder="Discovery call with the owner's representative"
        />
      )}

      <TextareaField
        control={form.control}
        name="notes"
        label={isNote ? 'Note' : 'What happened'}
        required={isNote}
        rows={isNote ? 6 : 4}
        placeholder={
          isNote
            ? 'Write what happened and what it means for the pursuit…'
            : 'What was discussed, decided or sent?'
        }
      />

      <DateField
        control={form.control}
        name="occurredAt"
        label="Date and time"
        required
        withTime
      />
    </FormDialog>
  )
}
