import {httpClient} from './httpClient';

export type TaskStatus =
  | 'not_started'
  | 'in_progress'
  | 'blocked'
  | 'submitted'
  | 'verified';
export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskSummary = {
  id: string;
  boardId: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null; // 'YYYY-MM-DD'
  assignee: {id: string; name: string; needsReassigning: boolean};
  progress: {done: number; total: number};
  selfAdded: boolean;
  lastActivityAt: string;
};

export type TaskDetail = TaskSummary & {
  description: string;
  checklist: {text: string; done: boolean}[];
  attachmentRequired: boolean;
  board: {id: string; name: string};
  archivedAt: string | null;
  blockedReason: string | null;
};

export type HistoryItem = {
  id: string;
  type: string;
  at: string;
  actor: {id: string; name: string};
  meta?: Record<string, unknown>;
};

export type SubmissionReview = {
  decision: 'verified' | 'sent_back';
  note: string | null;
  reviewedAt: string;
  reviewerName: string;
};

export type Submission = {
  id: string;
  review: SubmissionReview | null;
  summary: string;
  createdAt: string;
  attachments: {name: string; size: number; format: string}[];
};

export type TaskInput = {
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  checklist: {text: string; done: boolean}[];
  attachmentRequired: boolean;
};

export const taskApi = {
  listByBoard: async (boardId: string) =>
    (
      await httpClient.get<{tasks: TaskSummary[]}>('/tasks', {
        params: {boardId}
      })
    ).data.tasks,
  get: async (id: string) =>
    (
      await httpClient.get<{
        task: TaskDetail;
        history: HistoryItem[];
        submissions: Submission[];
      }>(`/tasks/${id}`)
    ).data,
  create: async (
    data: Omit<TaskInput, 'checklist'> & {
      boardId: string;
      assigneeId: string;
      checklist: {text: string}[];
    }
  ) => (await httpClient.post<{task: TaskSummary}>('/tasks', data)).data.task,
  update: async (id: string, data: Partial<TaskInput>) =>
    (await httpClient.patch<{task: TaskDetail}>(`/tasks/${id}`, data)).data
      .task,
  reassign: async (id: string, assigneeId: string) =>
    (
      await httpClient.post<{task: TaskDetail}>(`/tasks/${id}/reassign`, {
        assigneeId
      })
    ).data.task,
  archive: async (id: string) => {
    await httpClient.post(`/tasks/${id}/archive`);
  }
};
