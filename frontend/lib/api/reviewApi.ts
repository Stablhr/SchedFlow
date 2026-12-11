import {httpClient} from './httpClient';
import type {TaskDetail} from './taskApi';

export type ReviewItem = {
  taskId: string;
  title: string;
  boardName: string;
  assigneeName: string;
  dueDate: string | null;
  submissionId: string;
  submittedAt: string;
  summary: string;
  attachmentNames: string[];
  attachmentCount: number;
};

export const reviewApi = {
  list: async () =>
    (await httpClient.get<{reviews: ReviewItem[]}>('/reviews')).data.reviews,
  decide: async (
    taskId: string,
    decision: 'verified' | 'sent_back',
    note?: string
  ) =>
    (
      await httpClient.post<{task: TaskDetail}>(`/tasks/${taskId}/review`, {
        decision,
        note
      })
    ).data.task
};
