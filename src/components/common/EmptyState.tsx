import type { LucideIcon } from 'lucide-react'
import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  /** Primary call to action — usually the "create record" button. */
  action?: ReactNode
  className?: string
  /** Compact variant for empty panels inside a detail page. */
  size?: 'default' | 'sm'
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  size = 'default',
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-card/50 px-6 text-center',
        size === 'default' ? 'min-h-64 py-10' : 'min-h-40 py-6',
        className,
      )}
    >
      <Icon
        className={cn('mb-3 text-muted-foreground', size === 'default' ? 'size-8' : 'size-6')}
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <h3 className={cn('font-semibold', size === 'default' ? 'text-sm' : 'text-xs')}>{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
