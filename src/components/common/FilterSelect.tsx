import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface FilterSelectProps {
  label: string
  value: string | undefined
  onChange: (value: string | undefined) => void
  options: ReadonlyArray<string | { value: string; label: string }>
  /** Label for the "no filter" entry. */
  allLabel?: string
  className?: string
}

const ALL_VALUE = '__all__'

/**
 * Compact toolbar filter. Selecting the "all" entry clears the filter rather than setting
 * a sentinel value, so the URL only ever carries filters that are actually applied.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
  className,
}: FilterSelectProps) {
  const normalised = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option,
  )

  return (
    <Select
      value={value ?? ALL_VALUE}
      onValueChange={(next) => onChange(next === ALL_VALUE ? undefined : next)}
    >
      <SelectTrigger
        size="sm"
        aria-label={`Filter by ${label.toLowerCase()}`}
        className={cn('w-auto min-w-36 gap-1.5', value && 'border-primary/50 bg-accent/50', className)}
      >
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_VALUE}>{allLabel ?? `All ${label.toLowerCase()}`}</SelectItem>
        {normalised.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
