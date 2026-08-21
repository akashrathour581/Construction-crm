import { Toaster as SonnerToaster } from 'sonner'

import { useAppSelector } from '@/store/hooks'

/**
 * Application-wide notification surface. Mounted once in `App`; call `toast()` from
 * `@/lib/toast` anywhere to raise a message.
 */
export function Toaster() {
  const theme = useAppSelector((state) => state.ui.theme)

  return (
    <SonnerToaster
      theme={theme}
      position="bottom-right"
      closeButton
      richColors={false}
      // Keep toasts long enough to read an error, short enough not to nag.
      duration={5000}
      toastOptions={{
        classNames: {
          toast:
            'group rounded-md border border-border bg-card text-card-foreground shadow-md text-sm',
          description: 'text-muted-foreground text-xs',
          actionButton: 'bg-primary text-primary-foreground rounded-md text-xs px-2 py-1',
          cancelButton: 'bg-muted text-muted-foreground rounded-md text-xs px-2 py-1',
          error: 'border-destructive/30',
          success: 'border-success/30',
          warning: 'border-warning/30',
        },
      }}
    />
  )
}
