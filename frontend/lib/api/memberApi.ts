import {httpClient} from './httpClient';

export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export const memberApi = {
  list: async () =>
    (await httpClient.get<{members: Member[]}>('/members')).data.members
};
