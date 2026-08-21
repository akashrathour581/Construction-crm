import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export interface DetailField {
  label: string
  value: ReactNode
  /** Span two columns for long values such as an address or description. */
  wide?: boolean
}

interface DetailGridProps {
  fields: DetailField[]
  className?: string
  columns?: 2 | 3 | 4
}

/**
 * Read-only field grid used at the top of every detail page. Rendered as a description
 * list so the label/value relationship is exposed to assistive technology.
 */
export function DetailGrid({ fields, className, columns = 4 }: DetailGridProps) {
  return (
    <dl
      className={cn(
        'grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2',
        columns === 3 && 'lg:grid-cols-3',
        columns === 4 && 'lg:grid-cols-4',
        className,
      )}
    >
      {fields.map((field) => (
        <div key={field.label} className={cn('min-w-0', field.wide && 'sm:col-span-2')}>
          <dt className="text-xs text-muted-foreground">{field.label}</dt>
          <dd className="mt-1 text-sm break-words">{field.value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
