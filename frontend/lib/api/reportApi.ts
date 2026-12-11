import {httpClient} from './httpClient';

export type VerifiedTask = {
  taskId: string;
  title: string;
  boardName: string;
  assigneeId: string;
  assigneeName: string;
  verifiedAt: string;
  dueDate: string | null;
};

export type ReportMember = {
  id: string;
  name: string;
  status: 'active' | 'deactivated' | 'left';
  count: number;
};

export type Report = {
  verified: VerifiedTask[];
  members: ReportMember[];
  pendingReviews: number;
};

export const reportApi = {
  get: async (from: Date, to: Date) =>
    (
      await httpClient.get<Report>('/reports', {
        params: {from: from.toISOString(), to: to.toISOString()}
      })
    ).data
};
