import { FileQuestion } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'

export default function NotFoundPage() {
  useDocumentTitle('Page not found')
  const navigate = useNavigate()

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <FileQuestion className="mb-4 size-10 text-muted-foreground" strokeWidth={1.5} />
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        The page you are looking for does not exist, or the record has been removed.
      </p>
      <div className="mt-6 flex gap-2">
        <Button variant="outline" onClick={() => navigate(-1)}>
          Go back
        </Button>
        <Button asChild>
          <Link to={paths.dashboard}>Go to dashboard</Link>
        </Button>
      </div>
    </div>
  )
}
