import {useMutation, useQueryClient} from '@tanstack/react-query';
import {logout} from '@/lib/api/authApi';
import {meQueryKey} from './useMeQuery';

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: meQueryKey});
      await queryClient.resetQueries({queryKey: meQueryKey});
      // Drop the previous user's data so the next account never sees it.
      queryClient.removeQueries({predicate: q => q.queryKey[0] !== meQueryKey[0]});
    }
  });
}