import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { useCurrentUser } from '@/store/hooks'

export default function ForbiddenPage() {
  useDocumentTitle('Access denied')
  const user = useCurrentUser()

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <ShieldAlert className="mb-4 size-10 text-muted-foreground" strokeWidth={1.5} />
      <h1 className="text-xl font-semibold tracking-tight">You do not have access to this area</h1>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Your role{user ? ` (${user.role})` : ''} does not include permission for this section. Ask
        an administrator if you need it.
      </p>
      <Button asChild className="mt-6">
        <Link to={paths.dashboard}>Back to dashboard</Link>
      </Button>
    </div>
  )
}
