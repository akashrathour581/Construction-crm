import { z } from 'zod'

/**
 * Field builders shared by every form schema, so validation messages, trimming rules and
 * empty-value handling stay identical across the product.
 *
 * Deliberately no `.default()` and no `z.coerce`: both make a schema's input type differ
 * from its output type, which forces every `useForm` call to carry three type arguments.
 * Forms always supply explicit `defaultValues`, and numeric inputs are converted by
 * `NumberField` / `CurrencyField`, so the simpler contract holds.
 */

/** A required text field. Trims first so "   " is not accepted as input. */
export const requiredString = (label: string, max = 255) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`)

/** An optional text field. Empty string is the "not provided" value. */
export const optionalString = (max = 2000) =>
  z.string().trim().max(max, `Must be ${max} characters or fewer.`)

export const emailField = (label = 'Email address', required = true) => {
  const base = z.email({ message: `Enter a valid ${label.toLowerCase()}.` })
  return required ? base : z.union([base, z.literal('')])
}

/** Accepts common US formats; deliberately permissive because sales data is messy. */
export const phoneField = (required = false) => {
  const base = z
    .string()
    .trim()
    .regex(/^[+()\d\s.-]{7,20}$/, 'Enter a valid phone number.')
  return required ? base : z.union([base, z.literal('')])
}

export const urlField = () =>
  z
    .string()
    .trim()
    .max(255)
    .refine(
      (value) => value === '' || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+\S*$/.test(value),
      'Enter a valid website address.',
    )

/** Money. `CurrencyField` hands this a number, or `null` when the input is cleared. */
export const currencyField = (label: string, { min = 0 } = {}) =>
  z
    .number({ message: `${label} is required.` })
    .min(min, `${label} cannot be less than ${min.toLocaleString('en-US')}.`)
    .max(9_999_999_999, `${label} is too large.`)

export const optionalCurrencyField = (label: string, { min = 0 } = {}) =>
  currencyField(label, { min }).nullable()

export const percentField = (label: string) =>
  z
    .number({ message: `${label} is required.` })
    .min(0, `${label} cannot be negative.`)
    .max(100, `${label} cannot exceed 100.`)

export const ratingField = () =>
  z
    .number({ message: 'Rating is required.' })
    .min(0, 'Rating cannot be negative.')
    .max(5, 'Rating cannot exceed 5.')

/** `<input type="date">` value. The required variant rejects the empty string. */
export const dateField = (label: string, required = true) => {
  const base = z.string().trim()
  return required
    ? base
        .min(1, `${label} is required.`)
        .refine(
          (value) => !Number.isNaN(new Date(value).getTime()),
          `${label} must be a valid date.`,
        )
    : base
}

export const idField = (label: string, required = true) =>
  required ? z.string().trim().min(1, `${label} is required.`) : z.string().trim()

/** Reusable rule set for new passwords, matching Django's default validators. */
export const passwordField = () =>
  z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.')
    .refine((value) => /[A-Za-z]/.test(value), 'Password must contain at least one letter.')
    .refine((value) => /\d/.test(value), 'Password must contain at least one number.')
