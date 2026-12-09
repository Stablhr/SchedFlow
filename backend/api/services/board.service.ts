import {isValidObjectId, Types} from 'mongoose';
import {boardRepository} from '../repositories/board.repository';
import {taskRepository} from '../repositories/task.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import type {BoardDocument} from '../models/Board.model';

const toView = (b: BoardDocument) => ({id: String(b.id), name: b.name, description: b.description});

// A malformed id can never match (and would make Mongoose throw a CastError).
async function findOrThrow(workspaceId: string, id: string) {
  const board = isValidObjectId(id) ? await boardRepository.findActiveInWorkspace(id, workspaceId) : null;
  if (!board) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Board not found');
  return board;
}

export const boardService = {
  async list(workspaceId: string) {
    const [boards, counts] = await Promise.all([
      boardRepository.listActive(workspaceId),
      taskRepository.countActiveByBoards(workspaceId)
    ]);
    return boards.map((b) => ({...toView(b), taskCount: counts.get(String(b.id)) ?? 0}));
  },

  async create(member: {workspaceId: string}, data: {name: string; description: string}) {
    const board = await boardRepository.create({
      workspaceId: member.workspaceId as unknown as Types.ObjectId,
      name: data.name,
      description: data.description
    });
    return toView(board);
  },

  async update(workspaceId: string, id: string, data: {name?: string; description?: string}) {
    const board = await findOrThrow(workspaceId, id);
    const updated = await boardRepository.update(String(board.id), data);
    return toView(updated ?? board);
  },

  async archive(workspaceId: string, id: string) {
    const board = await findOrThrow(workspaceId, id);
    await boardRepository.archive(String(board.id));
    await taskRepository.archiveAllInBoard(String(board.id));
  }
};
