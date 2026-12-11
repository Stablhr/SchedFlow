import {isValidObjectId} from 'mongoose';
import {userRepository} from '../repositories/user.repository';
import {taskRepository} from '../repositories/task.repository';
import {refreshSessionRepository} from '../repositories/refreshSession.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';

async function findEmployee(workspaceId: string, id: string) {
  const user = isValidObjectId(id) ? await userRepository.findEmployeeInWorkspace(id, workspaceId) : null;
  if (!user) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Member not found');
  return user;
}

export const memberService = {
  async team(workspaceId: string) {
    const employees = await userRepository.listEmployees(workspaceId);
    const ids = employees.map((e) => String(e.id));
    const [stats, open] = await Promise.all([
      taskRepository.statsByAssignee(workspaceId, ids),
      ids.length ? taskRepository.listOpenByAssignees(workspaceId, ids) : []
    ]);
    const current = new Map<string, (typeof open)[number]>();
    for (const t of open) if (!current.has(String(t.assigneeId))) current.set(String(t.assigneeId), t); // newest first
    return employees
      .map((e) => {
        const id = String(e.id);
        const t = current.get(id);
        return {
          id,
          name: `${e.firstName} ${e.lastName}`,
          email: e.email,
          status: e.status,
          activeTaskCount: stats.get(id)?.active ?? 0,
          currentTask: t
            ? {id: String(t.id), title: t.title, status: t.status, progress: {done: t.checklist.filter((c) => c.done).length, total: t.checklist.length}}
            : null,
          lastActivityAt: stats.get(id)?.last ?? null
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async deactivate(workspaceId: string, id: string) {
    await findEmployee(workspaceId, id);
    await userRepository.setStatus(id, 'deactivated');
    await refreshSessionRepository.revokeAllForUser(id);
    return {id, status: 'deactivated' as const};
  },

  async reactivate(workspaceId: string, id: string) {
    await findEmployee(workspaceId, id);
    await userRepository.setStatus(id, 'active');
    return {id, status: 'active' as const};
  }
};
