import {httpClient} from './httpClient';
import type {TaskSummary} from './taskApi';

export type OverviewMember = {
  userId: string;
  name: string;
  activeTaskCount: number;
  lastActivityAt: string | null;
};

export type Overview = {
  openTasks: TaskSummary[];
  verifiedCount: number;
  members: OverviewMember[];
};

export const overviewApi = {
  get: async (from: Date, to: Date) =>
    (
      await httpClient.get<Overview>('/overview', {
        params: {from: from.toISOString(), to: to.toISOString()}
      })
    ).data
};
