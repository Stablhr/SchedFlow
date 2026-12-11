import {taskRepository} from '../repositories/task.repository';
import {userRepository} from '../repositories/user.repository';
import {boardRepository} from '../repositories/board.repository';
import {namesFor} from './task.service';
import {toDateOnly} from '../utils/dateOnly';

export const reportService = {
  async get(workspaceId: string, from: Date, to: Date) {
    const [tasks, employees, pendingReviews] = await Promise.all([
      taskRepository.listVerifiedBetween(workspaceId, from, to),
      userRepository.listEmployees(workspaceId),
      taskRepository.countSubmitted(workspaceId)
    ]);
    const boardIds = [...new Set(tasks.map((t) => String(t.boardId)))];
    const [boards, names] = await Promise.all([
      Promise.all(boardIds.map((b) => boardRepository.findInWorkspace(b, workspaceId))), // includes archived boards
      namesFor(tasks.map((t) => String(t.assigneeId)), workspaceId)
    ]);
    const boardName = new Map(boardIds.map((id, i) => [id, boards[i]?.name ?? '']));

    const counts = new Map<string, number>();
    for (const t of tasks) counts.set(String(t.assigneeId), (counts.get(String(t.assigneeId)) ?? 0) + 1);

    const members = new Map<string, {id: string; name: string; status: 'active' | 'deactivated' | 'left'; count: number}>();
    for (const e of employees) {
      const id = String(e.id);
      members.set(id, {id, name: `${e.firstName} ${e.lastName}`, status: e.status, count: counts.get(id) ?? 0});
    }
    // Someone who left the workspace still has verified work in this range.
    for (const [id, count] of counts) if (!members.has(id)) members.set(id, {id, name: names.get(id)?.name ?? 'Unknown', status: 'left', count});

    return {
      verified: tasks.map((t) => ({
        taskId: String(t.id),
        title: t.title,
        boardName: boardName.get(String(t.boardId)) ?? '',
        assigneeId: String(t.assigneeId),
        assigneeName: names.get(String(t.assigneeId))?.name ?? 'Unknown',
        verifiedAt: t.verifiedAt,
        dueDate: t.dueDate ? toDateOnly(t.dueDate) : null
      })),
      members: [...members.values()].sort((a, b) => a.name.localeCompare(b.name)),
      pendingReviews
    };
  }
};
