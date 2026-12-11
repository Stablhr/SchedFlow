import {httpClient} from './httpClient';

export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'deactivated';
  activeTaskCount: number;
  currentTask: {
    id: string;
    title: string;
    status: string;
    progress: {done: number; total: number};
  } | null;
  lastActivityAt: string | null;
};

export const memberApi = {
  list: async () =>
    (await httpClient.get<{members: Member[]}>('/members')).data.members,
  team: async () =>
    (await httpClient.get<{members: TeamMember[]}>('/members/team')).data
      .members,
  deactivate: async (id: string) =>
    (await httpClient.post(`/members/${id}/deactivate`)).data,
  reactivate: async (id: string) =>
    (await httpClient.post(`/members/${id}/reactivate`)).data
};
