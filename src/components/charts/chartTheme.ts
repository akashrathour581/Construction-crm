/**
 * Chart palette.
 *
 * Values are CSS custom properties rather than literals so charts follow the light/dark
 * theme automatically — SVG `fill`/`stroke` resolve `var()` the same way CSS does.
 */
export const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
] as const

export const CHART_SEMANTIC = {
  positive: 'var(--success)',
  negative: 'var(--destructive)',
  neutral: 'var(--muted-foreground)',
  primary: 'var(--primary)',
} as const

/** Shared axis/grid styling so every chart in the product reads as one system. */
export const axisProps = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  fontSize: 11,
  stroke: 'var(--muted-foreground)',
} as const

export const gridProps = {
  vertical: false,
  strokeDasharray: '3 3',
  stroke: 'var(--border)',
} as const

export function colorAt(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length]
}
