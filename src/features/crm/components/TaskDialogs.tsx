import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import {
  CheckboxField,
  DateField,
  FormRow,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/common/FormFields'
import { FormDialog } from '@/components/common/FormDialog'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import {
  completeTaskSchema,
  rescheduleTaskSchema,
  taskSchema,
  type CompleteTaskFormValues,
  type RescheduleTaskFormValues,
  type TaskFormValues,
} from '@/schemas/crm'
import { PRIORITIES, TASK_STATUSES, TASK_TYPES } from '@/types'
import type { ID, Task, TaskPayload } from '@/types'
import { formatDate, fromInputValue, toDateInputValue } from '@/utils/format'
import { applyServerErrors } from '@/utils/forms'

import {
  useCompleteTask,
  useCreateTask,
  useRescheduleTask,
  useUpdateTask,
} from '../hooks/useCrm'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

/** Which record the task hangs off. Prefilled from the page it was opened on. */
export interface TaskLinks {
  company?: ID | null
  contact?: ID | null
  opportunity?: ID | null
  bidder?: ID | null
}

interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task?: Task | null
  links?: TaskLinks
  contextLabel?: string
}

function emptyValues(): TaskFormValues {
  return {
    title: '',
    description: '',
    taskType: 'Phone Call',
    assignedToId: '',
    dueDate: toDateInputValue(new Date()),
    dueTime: '',
    priority: 'Medium',
    status: 'Open',
  }
}

/** Schedules the next touch on a pursuit or a bidder. */
export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  links,
  contextLabel,
}: TaskFormDialogProps) {
  const createMutation = useCreateTask()
  const updateMutation = useUpdateTask()
  const { data: userOptions = [] } = useUserOptions()

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: emptyValues(),
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      task
        ? {
            title: task.title,
            description: task.description,
            taskType: task.taskType,
            assignedToId: task.assignedTo?.id ?? '',
            dueDate: toDateInputValue(task.dueDate),
            dueTime: task.dueTime ?? '',
            priority: task.priority,
            status: task.status,
          }
        : { ...emptyValues(), assignedToId: userOptions[0]?.value ?? '' },
    )
  }, [open, task, form, userOptions])

  const onSubmit = async (values: TaskFormValues) => {
    const payload: TaskPayload = {
      title: values.title,
      description: values.description,
      taskType: values.taskType,
      assignedToId: values.assignedToId,
      dueDate: fromInputValue(values.dueDate).slice(0, 10),
      dueTime: values.dueTime || null,
      priority: values.priority,
      status: values.status,
      ...links,
    }

    try {
      if (task) await updateMutation.mutateAsync({ id: task.id, payload })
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
      title={task ? 'Edit task' : 'Schedule follow-up'}
      description={contextLabel ?? 'Follow-ups drive both the CRM chase and the bid call queue.'}
      submitLabel={task ? 'Save changes' : 'Schedule'}
      isPending={createMutation.isPending || updateMutation.isPending}
      size="md"
    >
      <TextField
        control={form.control}
        name="title"
        label="What needs doing"
        required
        placeholder="Call the estimator about the electrical package"
      />

      <FormRow columns={3}>
        <SelectField
          control={form.control}
          name="taskType"
          label="Type"
          required
          options={toOptions(TASK_TYPES)}
        />
        <DateField control={form.control} name="dueDate" label="Due date" required />
        <TextField
          control={form.control}
          name="dueTime"
          label="Time (optional)"
          type="time"
        />
      </FormRow>

      <FormRow columns={3}>
        <SelectField
          control={form.control}
          name="assignedToId"
          label="Assigned to"
          required
          options={userOptions}
        />
        <SelectField
          control={form.control}
          name="priority"
          label="Priority"
          required
          options={toOptions(PRIORITIES)}
        />
        <SelectField
          control={form.control}
          name="status"
          label="Status"
          required
          options={toOptions(TASK_STATUSES)}
        />
      </FormRow>

      <TextareaField control={form.control} name="description" label="Notes" rows={3} />
    </FormDialog>
  )
}

interface CompleteTaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: Task
}

/**
 * Closes out a task and, optionally, schedules the next one in the same step — the
 * detail that stops a chase queue from quietly emptying itself.
 */
export function CompleteTaskDialog({ open, onOpenChange, task }: CompleteTaskDialogProps) {
  const mutation = useCompleteTask()

  const form = useForm<CompleteTaskFormValues>({
    resolver: zodResolver(completeTaskSchema),
    defaultValues: { outcome: '', scheduleNext: false, nextDueDate: '', nextTitle: '' },
  })

  const scheduleNext = form.watch('scheduleNext')

  useEffect(() => {
    if (!open) return
    const inAWeek = new Date()
    inAWeek.setDate(inAWeek.getDate() + 7)
    form.reset({
      outcome: '',
      scheduleNext: false,
      nextDueDate: toDateInputValue(inAWeek),
      nextTitle: task.title,
    })
  }, [open, task, form])

  const onSubmit = async (values: CompleteTaskFormValues) => {
    try {
      await mutation.mutateAsync({
        id: task.id,
        payload: {
          outcome: values.outcome,
          nextDueDate: values.scheduleNext
            ? fromInputValue(values.nextDueDate).slice(0, 10)
            : null,
          nextTitle: values.scheduleNext ? values.nextTitle : undefined,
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
      title="Complete task"
      description={`${task.title} · due ${formatDate(task.dueDate)}`}
      submitLabel="Mark complete"
      isPending={mutation.isPending}
      size="md"
    >
      <TextareaField
        control={form.control}
        name="outcome"
        label="What happened"
        rows={3}
        placeholder="Spoke with the estimator — quote confirmed for Thursday."
      />

      <CheckboxField
        control={form.control}
        name="scheduleNext"
        label="Schedule the next follow-up"
        description="Keeps the record in the queue instead of dropping out of sight."
      />

      {scheduleNext && (
        <>
          <TextField control={form.control} name="nextTitle" label="Next task" />
          <DateField
            control={form.control}
            name="nextDueDate"
            label="Next follow-up date"
            required
          />
        </>
      )}
    </FormDialog>
  )
}

interface RescheduleTaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: Task
}

export function RescheduleTaskDialog({ open, onOpenChange, task }: RescheduleTaskDialogProps) {
  const mutation = useRescheduleTask()

  const form = useForm<RescheduleTaskFormValues>({
    resolver: zodResolver(rescheduleTaskSchema),
    defaultValues: { dueDate: '', dueTime: '' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({ dueDate: toDateInputValue(task.dueDate), dueTime: task.dueTime ?? '' })
  }, [open, task, form])

  const onSubmit = async (values: RescheduleTaskFormValues) => {
    try {
      await mutation.mutateAsync({
        id: task.id,
        dueDate: fromInputValue(values.dueDate).slice(0, 10),
        dueTime: values.dueTime || null,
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
      title="Reschedule task"
      description={task.title}
      submitLabel="Reschedule"
      isPending={mutation.isPending}
      size="md"
    >
      <FormRow>
        <DateField control={form.control} name="dueDate" label="New due date" required />
        <TextField control={form.control} name="dueTime" label="Time (optional)" type="time" />
      </FormRow>
    </FormDialog>
  )
}
