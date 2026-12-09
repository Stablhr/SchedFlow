import {httpClient} from './httpClient';

export type PendingInvite = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  expiresAt: string;
};

export const inviteApi = {
  create: async (data: {email: string; firstName: string; lastName: string}) =>
    (await httpClient.post<PendingInvite>('/invites', data)).data,
  listPending: async () =>
    (await httpClient.get<PendingInvite[]>('/invites')).data,
  revoke: async (id: string) => {
    await httpClient.delete(`/invites/${id}`);
  },
  lookup: async (token: string) =>
    (
      await httpClient.post<{
        email: string;
        firstName: string;
        workspaceName: string;
      }>('/invites/lookup', {token})
    ).data,
  accept: async (data: {token: string; password: string}) =>
    (await httpClient.post<{email: string}>('/invites/accept', data)).data
};
