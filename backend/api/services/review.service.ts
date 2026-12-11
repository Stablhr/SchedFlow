import {isValidObjectId, Types} from 'mongoose';
import {taskRepository} from '../repositories/task.repository';
import {submissionRepository} from '../repositories/submission.repository';
import {boardRepository} from '../repositories/board.repository';
import {detailOf, namesFor, record, type Member} from './task.service';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import {toDateOnly} from '../utils/dateOnly';
import type {ReviewInput} from '../dtos/task.dto';

export const reviewService = {
  async review(member: Member, id: string, dto: ReviewInput) {
    const notFound = new ApiError(404, ErrorCodes.NOT_FOUND, 'Task not found');
    if (!isValidObjectId(id)) throw notFound;
    const existing = await taskRepository.findInWorkspace(id, member.workspaceId);
    if (!existing || existing.archivedAt) throw notFound;

    // Look up before claiming: once sent back, the employee could resubmit and the review would land on the new submission.
    const latest = await submissionRepository.findLatestByTask(member.workspaceId, id);
    const now = new Date();
    const task = await taskRepository.claimReview(id, member.workspaceId, dto.decision, member.userId, now);
    if (!task) throw new ApiError(409, ErrorCodes.INVALID_TRANSITION, 'Only submitted work can be reviewed');

    try {
      if (latest) {
        await submissionRepository.setReview(String(latest.id), {
          decision: dto.decision,
          ...(dto.note && {note: dto.note}),
          reviewedBy: member.userId as unknown as Types.ObjectId,
          reviewedAt: now
        });
      }
      await record(member, task, dto.decision, dto.decision === 'sent_back' ? {note: dto.note} : undefined);
    } catch (error) {
      await taskRepository.unclaimReview(id, member.workspaceId, dto.decision === 'verified' ? 'verified' : 'in_progress').catch(() => undefined); // best effort
      throw error;
    }
    return {task: await detailOf(task, member.workspaceId)};
  },

  async list(workspaceId: string) {
    const tasks = await taskRepository.listSubmitted(workspaceId);
    const boardIds = [...new Set(tasks.map((t) => String(t.boardId)))];
    const [latest, boards, names] = await Promise.all([
      submissionRepository.latestForTasks(workspaceId, tasks.map((t) => String(t.id))),
      Promise.all(boardIds.map((b) => boardRepository.findInWorkspace(b, workspaceId))), // includes archived boards
      namesFor(tasks.map((t) => String(t.assigneeId)), workspaceId)
    ]);
    const boardName = new Map(boardIds.map((id, i) => [id, boards[i]?.name ?? '']));
    return tasks
      .flatMap((t) => {
        const s = latest.get(String(t.id));
        return s ? [{t, s}] : [];
      })
      .sort((a, b) => b.s.createdAt.getTime() - a.s.createdAt.getTime())
      .map(({t, s}) => ({
        taskId: String(t.id),
        title: t.title,
        boardName: boardName.get(String(t.boardId)) ?? '',
        assigneeName: names.get(String(t.assigneeId))?.name ?? 'Unknown',
        dueDate: t.dueDate ? toDateOnly(t.dueDate) : null,
        submissionId: String(s.id),
        submittedAt: s.createdAt,
        summary: s.summary,
        attachmentNames: s.attachments.map((a) => a.name),
        attachmentCount: s.attachments.length
      }));
  }
};
