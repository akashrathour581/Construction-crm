import { cn } from '@/lib/utils'

interface SummaryStatProps {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'positive' | 'warning' | 'negative'
  className?: string
}

const TONE = {
  default: 'text-foreground',
  positive: 'text-success',
  warning: 'text-warning',
  negative: 'text-destructive',
} as const

/**
 * Inline figure used inside detail-page panels, where a full `KpiCard` would be too
 * heavy but a plain sentence would bury the number.
 */
export function SummaryStat({ label, value, hint, tone = 'default', className }: SummaryStatProps) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 text-lg font-semibold tabular-nums', TONE[tone])}>{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
