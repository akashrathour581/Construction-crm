import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: string
  icon?: LucideIcon
  /** Secondary line: a comparison, a breakdown or a caveat. */
  hint?: string
  tone?: 'neutral' | 'positive' | 'negative' | 'warning'
  /** Makes the whole tile a link into the filtered list it summarises. */
  to?: string
}

const TONE_TEXT = {
  neutral: 'text-muted-foreground',
  positive: 'text-success',
  negative: 'text-destructive',
  warning: 'text-warning',
} as const

/** Headline metric tile. Kept deliberately plain so the number is the loudest thing. */
export function KpiCard({ label, value, icon: Icon, hint, tone = 'neutral', to }: KpiCardProps) {
  const body = (
    <CardContent className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      </div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <div className={cn('mt-1 text-xs', TONE_TEXT[tone])}>{hint}</div>}
    </CardContent>
  )

  if (to) {
    return (
      <Card className="transition-colors hover:border-primary/40 hover:bg-accent/40">
        <Link to={to} className="block rounded-lg focus-visible:ring-2 focus-visible:ring-ring">
          {body}
        </Link>
      </Card>
    )
  }

  return <Card>{body}</Card>
}
