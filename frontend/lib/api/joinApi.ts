import {httpClient} from './httpClient';

export type JoinStatus = {
  request: {
    workspaceName: string;
    requestedAt: string;
    declined: boolean;
  } | null;
  inWorkspace: boolean;
};

export const joinApi = {
  status: async () => (await httpClient.get<JoinStatus>('/join')).data,
  request: async (code: string) =>
    (await httpClient.post<{request: JoinStatus['request']}>('/join', {code}))
      .data,
  cancel: async () => {
    await httpClient.delete('/join');
  },
  leave: async () => {
    await httpClient.post('/join/leave');
  }
};
