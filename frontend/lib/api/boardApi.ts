import {httpClient} from './httpClient';

export type Board = {
  id: string;
  name: string;
  description: string;
  taskCount: number;
};

type BoardInput = {name?: string; description?: string};

export const boardApi = {
  list: async () =>
    (await httpClient.get<{boards: Board[]}>('/boards')).data.boards,
  create: async (data: {name: string; description?: string}) =>
    (
      await httpClient.post<{board: Omit<Board, 'taskCount'>}>('/boards', data)
    ).data.board,
  update: async (id: string, data: BoardInput) =>
    (
      await httpClient.patch<{board: Omit<Board, 'taskCount'>}>(
        `/boards/${id}`,
        data
      )
    ).data.board,
  archive: async (id: string) => {
    await httpClient.post(`/boards/${id}/archive`);
  }
};
