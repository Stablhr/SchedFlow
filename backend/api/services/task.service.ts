import {isValidObjectId, Types} from 'mongoose';
import {boardRepository} from '../repositories/board.repository';
import {taskRepository} from '../repositories/task.repository';
import {userRepository} from '../repositories/user.repository';
import {activityRepository} from '../repositories/activity.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import {fromDateOnly, toDateOnly} from '../utils/dateOnly';
import type {TaskDocument} from '../models/Task.model';
import type {CreateTaskInput} from '../dtos/task.dto';

type Names = Map<string, string>;
const fullName = (u: {firstName: string; lastName: string}) => `${u.firstName} ${u.lastName}`;

// One user lookup per distinct id. Unknown users (deleted) show as "Unknown".
async function namesFor(ids: string[]): Promise<Names> {
  const unique = [...new Set(ids)];
  const users = await Promise.all(unique.map((id) => userRepository.findById(id)));
  return new Map(unique.map((id, i) => [id, users[i] ? fullName(users[i]) : 'Unknown']));
}

const toSummary = (t: TaskDocument, names: Names) => ({
  id: String(t.id),
  boardId: String(t.boardId),
  title: t.title,
  priority: t.priority,
  status: t.status,
  dueDate: t.dueDate ? toDateOnly(t.dueDate) : null,
  assignee: {id: String(t.assigneeId), name: names.get(String(t.assigneeId)) ?? 'Unknown'},
  progress: {done: t.checklist.filter((c) => c.done).length, total: t.checklist.length},
  selfAdded: String(t.createdBy) === String(t.assigneeId),
  lastActivityAt: t.lastActivityAt
});

const toDetail = (t: TaskDocument, names: Names, board: {id: string; name: string}) => ({
  ...toSummary(t, names),
  description: t.description,
  checklist: t.checklist.map((c) => ({text: c.text, done: c.done})),
  attachmentRequired: t.attachmentRequired,
  board,
  archivedAt: t.archivedAt
});

export const taskService = {
  async create(member: {userId: string; workspaceId: string}, dto: CreateTaskInput) {
    const board = await boardRepository.findActiveInWorkspace(dto.boardId, member.workspaceId);
    if (!board) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Board not found');
    const assignee = await userRepository.findActiveEmployee(dto.assigneeId, member.workspaceId);
    if (!assignee) throw new ApiError(400, ErrorCodes.INVALID_ASSIGNEE, 'Assignee must be an active employee');

    const task = await taskRepository.create({
      workspaceId: member.workspaceId as unknown as Types.ObjectId,
      boardId: dto.boardId as unknown as Types.ObjectId,
      title: dto.title,
      description: dto.description,
      assigneeId: dto.assigneeId as unknown as Types.ObjectId,
      createdBy: member.userId as unknown as Types.ObjectId,
      dueDate: fromDateOnly(dto.dueDate),
      priority: dto.priority,
      status: 'not_started',
      checklist: dto.checklist.map((c) => ({text: c.text, done: false})),
      attachmentRequired: dto.attachmentRequired
    });
    await activityRepository.create({
      workspaceId: member.workspaceId as unknown as Types.ObjectId,
      taskId: task.id as Types.ObjectId,
      actorId: member.userId as unknown as Types.ObjectId,
      type: 'created'
    });
    return toSummary(task, new Map([[dto.assigneeId, fullName(assignee)]]));
  },

  async listByBoard(workspaceId: string, boardId: string) {
    const board = isValidObjectId(boardId) ? await boardRepository.findActiveInWorkspace(boardId, workspaceId) : null;
    if (!board) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Board not found');
    const tasks = await taskRepository.listActiveByBoard(workspaceId, boardId);
    const names = await namesFor(tasks.map((t) => String(t.assigneeId)));
    return tasks.map((t) => toSummary(t, names));
  },

  async get(workspaceId: string, id: string) {
    const task = isValidObjectId(id) ? await taskRepository.findInWorkspace(id, workspaceId) : null;
    if (!task) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Task not found');

    const [board, events] = await Promise.all([
      boardRepository.findInWorkspace(String(task.boardId), workspaceId),
      activityRepository.listByTask(workspaceId, String(task.id))
    ]);
    const names = await namesFor([String(task.assigneeId), ...events.map((e) => String(e.actorId))]);
    return {
      task: toDetail(task, names, {id: String(task.boardId), name: board?.name ?? ''}),
      history: events.map((e) => ({
        id: String(e.id),
        type: e.type,
        at: e.at,
        actor: {id: String(e.actorId), name: names.get(String(e.actorId)) ?? 'Unknown'},
        meta: e.meta
      }))
    };
  }
};
