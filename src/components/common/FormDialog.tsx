import { AlertCircle, Loader2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { FieldValues, SubmitHandler, UseFormReturn } from 'react-hook-form'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { cn } from '@/lib/utils'
import { rootErrorMessage } from '@/utils/forms'

import { ConfirmDialog } from './ConfirmDialog'

interface FormDialogProps<TValues extends FieldValues> {
  open: boolean
  onOpenChange: (open: boolean) => void
  form: UseFormReturn<TValues>
  onSubmit: SubmitHandler<TValues>
  title: string
  description?: string
  submitLabel?: string
  cancelLabel?: string
  isPending?: boolean
  /** Extra action rendered next to submit, e.g. "Save and add another". */
  secondaryAction?: ReactNode
  size?: 'md' | 'lg' | 'xl'
  children: ReactNode
}

const SIZES = { md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' } as const

/**
 * Shell for every create/edit dialog in the app.
 *
 * Owns the parts that are easy to get wrong per-form: the submit/pending state, server
 * error surfacing, and an unsaved-changes guard so a half-filled record is never lost to
 * a stray click on the overlay.
 */
export function FormDialog<TValues extends FieldValues>({
  open,
  onOpenChange,
  form,
  onSubmit,
  title,
  description,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  isPending = false,
  secondaryAction,
  size = 'lg',
  children,
}: FormDialogProps<TValues>) {
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const serverError = rootErrorMessage(form)

  const requestClose = (next: boolean) => {
    if (next) {
      onOpenChange(true)
      return
    }
    if (isPending) return
    if (form.formState.isDirty && !form.formState.isSubmitSuccessful) {
      setConfirmDiscard(true)
      return
    }
    onOpenChange(false)
  }

  const discard = () => {
    setConfirmDiscard(false)
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={requestClose}>
        <DialogContent className={cn(SIZES[size])}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex min-h-0 flex-1 flex-col"
              noValidate
            >
              <DialogBody className="space-y-5">
                {serverError && (
                  <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription className="text-foreground">{serverError}</AlertDescription>
                  </Alert>
                )}
                {children}
              </DialogBody>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => requestClose(false)}
                  disabled={isPending}
                >
                  {cancelLabel}
                </Button>
                {secondaryAction}
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="animate-spin" />}
                  {submitLabel}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={discard}
        title="Discard unsaved changes?"
        description="You have edits that have not been saved. Closing now will lose them."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
      />
    </>
  )
}
