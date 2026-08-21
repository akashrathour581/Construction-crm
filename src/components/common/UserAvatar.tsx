import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { initials } from '@/utils/format'
import type { UserSummary } from '@/types'

interface UserAvatarProps {
  user: Pick<UserSummary, 'fullName' | 'avatarUrl'> | null | undefined
  size?: 'xs' | 'sm' | 'md'
  /** Render the name next to the avatar. */
  showName?: boolean
  /** Secondary line under the name (role, job title). */
  caption?: string
  className?: string
}

const SIZES = { xs: 'size-6 text-[9px]', sm: 'size-7 text-[10px]', md: 'size-9 text-xs' } as const

/** Avatar + optional name, used in tables, timelines and the header menu. */
export function UserAvatar({
  user,
  size = 'sm',
  showName = false,
  caption,
  className,
}: UserAvatarProps) {
  const name = user?.fullName ?? 'Unassigned'

  const avatar = (
    <Avatar className={cn(SIZES[size], !showName && className)}>
      {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
      <AvatarFallback>{initials(user?.fullName)}</AvatarFallback>
    </Avatar>
  )

  if (!showName) return avatar

  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      {avatar}
      <span className="min-w-0">
        <span className="block truncate text-sm">{name}</span>
        {caption && <span className="block truncate text-xs text-muted-foreground">{caption}</span>}
      </span>
    </span>
  )
}
