import {httpClient} from './httpClient';
import type {
  HistoryItem,
  Submission,
  TaskDetail,
  TaskInput,
  TaskSummary
} from './taskApi';

export type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  type: string;
};

export type MyTaskStatus = 'not_started' | 'in_progress' | 'blocked';

export const myTaskApi = {
  boards: async () =>
    (await httpClient.get<{boards: {id: string; name: string}[]}>('/my/boards'))
      .data.boards,
  list: async () =>
    (await httpClient.get<{tasks: TaskSummary[]}>('/my/tasks')).data.tasks,
  get: async (id: string) =>
    (
      await httpClient.get<{
        task: TaskDetail;
        history: HistoryItem[];
        submissions: Submission[];
      }>(`/my/tasks/${id}`)
    ).data,
  create: async (
    data: Omit<TaskInput, 'checklist'> & {
      boardId: string;
      checklist: {text: string}[];
    }
  ) =>
    (await httpClient.post<{task: TaskSummary}>('/my/tasks', data)).data.task,
  setStatus: async (id: string, status: MyTaskStatus, blockedReason?: string) =>
    (
      await httpClient.post<{task: TaskDetail}>(`/my/tasks/${id}/status`, {
        status,
        blockedReason
      })
    ).data.task,
  tick: async (id: string, index: number, done: boolean) =>
    (
      await httpClient.post<{task: TaskDetail}>(
        `/my/tasks/${id}/checklist/${index}`,
        {done}
      )
    ).data.task,
  signUpload: async (id: string) =>
    (await httpClient.post<UploadSignature>(`/my/tasks/${id}/uploads`)).data,
  submit: async (
    id: string,
    data: {
      summary: string;
      attachments: {publicId: string; resourceType: string; name: string}[];
    }
  ) =>
    (
      await httpClient.post<{task: TaskDetail}>(
        `/my/tasks/${id}/submissions`,
        data
      )
    ).data.task,
  attachmentUrl: async (submissionId: string, index: number) =>
    (
      await httpClient.get<{url: string}>(
        `/submissions/${submissionId}/attachments/${index}/url`
      )
    ).data.url
};
