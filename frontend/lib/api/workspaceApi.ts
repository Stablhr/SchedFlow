import {httpClient} from './httpClient';

export type JoinRequest = {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  requestedAt: string;
};

export const workspaceApi = {
  getJoinCode: async () =>
    (await httpClient.get<{code: string}>('/workspace/join-code')).data.code,
  resetJoinCode: async () =>
    (await httpClient.post<{code: string}>('/workspace/join-code/reset')).data
      .code,
  listJoinRequests: async () =>
    (await httpClient.get<{requests: JoinRequest[]}>('/workspace/join-requests'))
      .data.requests,
  approve: async (userId: string) => {
    await httpClient.post(`/workspace/join-requests/${userId}/approve`);
  },
  decline: async (userId: string) => {
    await httpClient.post(`/workspace/join-requests/${userId}/decline`);
  }
};
