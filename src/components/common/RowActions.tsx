import { Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface RowActionsProps {
  /** Detail route for the record. */
  viewTo?: string
  onEdit?: () => void
  onDelete?: () => void
  canEdit?: boolean
  canDelete?: boolean
  /** Extra menu entries rendered above the destructive action. */
  children?: React.ReactNode
  label?: string
}

/**
 * Per-row action menu used by every list. Renders nothing when the user has no actions
 * available, rather than showing a menu that only contains "view".
 */
export function RowActions({
  viewTo,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
  children,
  label = 'Row actions',
}: RowActionsProps) {
  const navigate = useNavigate()

  const showEdit = Boolean(onEdit) && canEdit
  const showDelete = Boolean(onDelete) && canDelete

  if (!viewTo && !showEdit && !showDelete && !children) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={label}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {viewTo && (
          <DropdownMenuItem onSelect={() => navigate(viewTo)}>
            <Eye />
            Open record
          </DropdownMenuItem>
        )}
        {showEdit && (
          <DropdownMenuItem onSelect={() => onEdit?.()}>
            <Pencil />
            Edit
          </DropdownMenuItem>
        )}
        {children}
        {showDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete?.()}>
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
