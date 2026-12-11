import {taskRepository} from '../repositories/task.repository';
import {userRepository} from '../repositories/user.repository';
import {namesFor, toSummary} from './task.service';

export const overviewService = {
  async get(workspaceId: string, from: Date, to: Date) {
    const [open, verifiedCount, employees] = await Promise.all([
      taskRepository.listOpen(workspaceId),
      taskRepository.countVerifiedBetween(workspaceId, from, to),
      userRepository.listActiveEmployees(workspaceId)
    ]);
    const [names, stats] = await Promise.all([
      namesFor(open.map((t) => String(t.assigneeId)), workspaceId),
      taskRepository.statsByAssignee(workspaceId, employees.map((e) => String(e.id)))
    ]);
    const members = employees
      .map((e) => ({
        userId: String(e.id),
        name: `${e.firstName} ${e.lastName}`,
        activeTaskCount: stats.get(String(e.id))?.active ?? 0,
        lastActivityAt: stats.get(String(e.id))?.last ?? null
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return {openTasks: open.map((t) => toSummary(t, names)), verifiedCount, members};
  }
};
