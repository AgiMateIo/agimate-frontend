import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import apiService from '@/services/api';
import type { AdminUserResponse, PagedResponse, UserRole } from '@/types';

// 'ALL' is the UI's "no filter" value — the request omits `role` entirely.
export type RoleFilter = UserRole | 'ALL';

export const adminKeys = {
  all: ['admin'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  userList: (search: string, role: RoleFilter, page: number, size: number) =>
    [...adminKeys.users(), 'list', search, role, page, size] as const,
  user: (id: string) => [...adminKeys.users(), 'item', id] as const,
};

export const adminUsersListOptions = (
  search: string,
  role: RoleFilter,
  page: number,
  size: number,
) =>
  queryOptions({
    queryKey: adminKeys.userList(search, role, page, size),
    queryFn: () =>
      apiService.getAdminUsers({
        search: search || undefined,
        role: role === 'ALL' ? undefined : role,
        page,
        size,
      }),
  });

export function useAdminUsersQuery(
  search: string,
  role: RoleFilter,
  page: number,
  size: number,
) {
  return useSuspenseQuery(adminUsersListOptions(search, role, page, size));
}

// Non-suspense: the page header must stay on screen while the row loads, and a
// failed lookup falls back to the id rather than replacing the page. `enabled`
// lets the page gate the fetch itself, not merely the render of its result.
export function useAdminUserQuery(id: string, enabled = true) {
  return useQuery({
    queryKey: adminKeys.user(id),
    queryFn: () => apiService.getAdminUser(id),
    enabled,
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) =>
      apiService.updateAdminUserRole(id, { role }),
    // The response carries the updated user, so patch the cached pages in place
    // instead of invalidating: the list is ordered by registration date, so a
    // role change never moves a row. Under an active role filter the row then
    // shows a role it no longer matches until the next fetch — deliberate, so
    // the result and the propagation notice stay on screen instead of the row
    // vanishing from under the admin who just changed it.
    onSuccess: (updated) => {
      // Only the paged lists share the page shape; the profile row sits under
      // the same `users()` prefix and must be patched on its own.
      queryClient.setQueriesData<PagedResponse<AdminUserResponse>>(
        { queryKey: [...adminKeys.users(), 'list'] },
        (page) =>
          page
            ? {
                ...page,
                content: page.content.map((u) => (u.id === updated.id ? updated : u)),
              }
            : page,
      );
      queryClient.setQueryData<AdminUserResponse>(adminKeys.user(updated.id), updated);
    },
  });
}
