import { cn } from '@/lib/utils'
import { statusTone, TONE_CLASSES, TONE_DOT_CLASSES } from '@/utils/status'
import type { Tone } from '@/types'

interface StatusBadgeProps {
  status: string | null | undefined
  /** Override the automatic tone when a status means something unusual in context. */
  tone?: Tone
  /** Show a leading dot — useful in dense tables where colour alone is too subtle. */
  withDot?: boolean
  className?: string
}

/**
 * Status pill used for every enumerated value in the product (project status, bid status,
 * priority, record status). Colour comes from one shared map so the same word never means
 * two different things.
 */
export function StatusBadge({ status, tone, withDot = false, className }: StatusBadgeProps) {
  if (!status) return <span className="text-muted-foreground">—</span>

  const resolved = tone ?? statusTone(status)

  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_CLASSES[resolved],
        className,
      )}
    >
      {withDot && (
        <span
          className={cn('size-1.5 rounded-full', TONE_DOT_CLASSES[resolved])}
          aria-hidden="true"
        />
      )}
      {status}
    </span>
  )
}
