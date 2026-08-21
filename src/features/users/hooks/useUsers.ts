import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { queryKeys } from '@/lib/queryKeys'
import { toast } from '@/lib/toast'
import { authService, userService } from '@/services'
import type { ID, ListParams, Role, User } from '@/types'

export function useUsersQuery(params: ListParams = {}) {
  return useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: () => userService.list(params),
    placeholderData: (previous) => previous,
  })
}

/**
 * Every owner/assignee picker in the app. Cached for five minutes because the staff list
 * changes far less often than the records attached to it.
 */
export function useUserOptions() {
  return useQuery({
    queryKey: queryKeys.users.options(),
    queryFn: () => userService.options(),
    staleTime: 5 * 60_000,
  })
}

/** Role definitions and business thresholds, served from the same matrix the API enforces. */
export function useAppMetaQuery() {
  return useQuery({
    queryKey: queryKeys.auth.meta(),
    queryFn: () => authService.meta(),
    staleTime: 30 * 60_000,
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload: Partial<User> & { role?: Role } }) =>
      userService.updateUser(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
      toast.success('User updated')
    },
    onError: (error) => toast.error(error, 'Could not update the user.'),
  })
}

export function useSetUserActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isActive }: { id: ID; isActive: boolean }) =>
      userService.setActive(id, isActive),
    onSuccess: (user) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
      toast.success(user.status === 'Active' ? 'Account activated' : 'Account deactivated')
    },
    onError: (error) => toast.error(error, 'Could not change the account status.'),
  })
}
