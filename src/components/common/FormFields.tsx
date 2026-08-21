import type { ReactNode } from 'react'
import type { Control, FieldPath, FieldValues } from 'react-hook-form'

import { Checkbox } from '@/components/ui/checkbox'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { SelectOption } from '@/types'

/**
 * Field wrappers over React Hook Form + shadcn primitives.
 *
 * Every form in the app is assembled from these, so labels, required markers, help text
 * and error announcement behave identically without each form re-implementing them.
 */
interface BaseFieldProps<TValues extends FieldValues> {
  control: Control<TValues>
  name: FieldPath<TValues>
  label: string
  description?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function TextField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
  type = 'text',
  placeholder,
  autoComplete,
  inputMode,
}: BaseFieldProps<TValues> & {
  type?: string
  placeholder?: string
  autoComplete?: string
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'tel' | 'url'
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              type={type}
              value={field.value ?? ''}
              placeholder={placeholder}
              autoComplete={autoComplete}
              inputMode={inputMode}
              disabled={disabled}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/**
 * Numeric input. The DOM always gives back a string, so this converts on the way in and
 * stores `null` when cleared — keeping the form value the same shape the schema expects.
 */
export function NumberField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
  min,
  max,
  step = 1,
  placeholder,
  /** Store `null` instead of an empty value when the field is cleared. */
  nullable = false,
}: BaseFieldProps<TValues> & {
  min?: number
  max?: number
  step?: number
  placeholder?: string
  nullable?: boolean
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <FormControl>
            <Input
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              type="number"
              min={min}
              max={max}
              step={step}
              inputMode="numeric"
              placeholder={placeholder}
              disabled={disabled}
              value={field.value === null || field.value === undefined ? '' : String(field.value)}
              onChange={(event) => {
                const raw = event.target.value
                if (raw === '') {
                  field.onChange(nullable ? null : undefined)
                  return
                }
                field.onChange(Number(raw))
              }}
              className="tabular-nums"
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Money input. Stores a number, displays a plain numeric field with a currency prefix. */
export function CurrencyField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
}: BaseFieldProps<TValues>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <div className="relative">
            <span
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden="true"
            >
              $
            </span>
            <FormControl>
              <Input
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                type="number"
                min={0}
                step={1000}
                inputMode="numeric"
                value={field.value === null || field.value === undefined ? '' : String(field.value)}
                onChange={(event) =>
                  field.onChange(
                    event.target.value === '' ? undefined : Number(event.target.value),
                  )
                }
                disabled={disabled}
                className="pl-7 tabular-nums"
              />
            </FormControl>
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function TextareaField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
  rows = 4,
  placeholder,
}: BaseFieldProps<TValues> & { rows?: number; placeholder?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <FormControl>
            <Textarea
              {...field}
              rows={rows}
              value={field.value ?? ''}
              placeholder={placeholder}
              disabled={disabled}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function SelectField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
  options,
  placeholder = 'Select…',
  /** Adds a "None" entry that clears the value. */
  allowEmpty = false,
  emptyLabel = 'None',
}: BaseFieldProps<TValues> & {
  options: SelectOption[]
  placeholder?: string
  allowEmpty?: boolean
  emptyLabel?: string
}) {
  const EMPTY_VALUE = '__none__'

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <Select
            value={field.value ? String(field.value) : allowEmpty ? EMPTY_VALUE : undefined}
            onValueChange={(value) => field.onChange(value === EMPTY_VALUE ? '' : value)}
            disabled={disabled || options.length === 0}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {allowEmpty && <SelectItem value={EMPTY_VALUE}>{emptyLabel}</SelectItem>}
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function CheckboxField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: Omit<BaseFieldProps<TValues>, 'required'>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={cn('flex-row items-start gap-2.5', className)}>
          <FormControl>
            <Checkbox
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              disabled={disabled}
              className="mt-0.5"
            />
          </FormControl>
          <div className="grid gap-0.5">
            <FormLabel className="cursor-pointer">{label}</FormLabel>
            {description && <FormDescription>{description}</FormDescription>}
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  )
}

export function SwitchField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: Omit<BaseFieldProps<TValues>, 'required'>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem
          className={cn(
            'flex-row items-center justify-between gap-4 rounded-md border border-border p-3',
            className,
          )}
        >
          <div className="grid gap-0.5">
            <FormLabel className="cursor-pointer">{label}</FormLabel>
            {description && <FormDescription>{description}</FormDescription>}
          </div>
          <FormControl>
            <Switch
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              disabled={disabled}
            />
          </FormControl>
        </FormItem>
      )}
    />
  )
}

/** Wraps native date / datetime-local inputs, which are keyboard- and mobile-friendly. */
export function DateField<TValues extends FieldValues>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
  withTime = false,
}: BaseFieldProps<TValues> & { withTime?: boolean }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel required={required}>{label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              type={withTime ? 'datetime-local' : 'date'}
              value={field.value ?? ''}
              disabled={disabled}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Two-column responsive row for grouping related fields. */
export function FormRow({
  children,
  columns = 2,
}: {
  children: ReactNode
  columns?: 1 | 2 | 3
}) {
  return (
    <div
      className={cn(
        'grid gap-4',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3',
      )}
    >
      {children}
    </div>
  )
}

/** Titled group inside a long form. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}
