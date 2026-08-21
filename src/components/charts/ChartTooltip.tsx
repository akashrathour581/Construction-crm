import type { TooltipContentProps } from 'recharts'

interface ChartTooltipProps extends Partial<TooltipContentProps<number, string>> {
  /** Formats each series value, e.g. as currency. */
  format?: (value: number, name: string) => string
  /** Overrides the bold heading; defaults to the category label. */
  labelFormat?: (label: string) => string
}

/**
 * Shared tooltip body for every Recharts chart. Recharts' default tooltip ignores the
 * theme tokens, so this renders in the same card/border colours as the rest of the UI.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  format,
  labelFormat,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-2 text-xs shadow-md">
      {label !== undefined && (
        <p className="mb-1 font-medium text-popover-foreground">
          {labelFormat ? labelFormat(String(label)) : String(label)}
        </p>
      )}
      <ul className="flex flex-col gap-0.5">
        {payload.map((entry, index) => {
          const name = String(entry.name ?? '')
          const value = Number(entry.value ?? 0)
          return (
            <li key={`${name}-${index}`} className="flex items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span className="text-muted-foreground">{name}</span>
              <span className="ml-auto font-medium tabular-nums text-popover-foreground">
                {format ? format(value, name) : value.toLocaleString('en-US')}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
