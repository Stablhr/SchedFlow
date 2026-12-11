import {isValidObjectId, Types} from 'mongoose';
import {taskRepository} from '../repositories/task.repository';
import {submissionRepository} from '../repositories/submission.repository';
import {boardService} from './board.service';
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

    const task = await taskRepository.claimReview(id, member.workspaceId, dto.decision, member.userId);
    if (!task) throw new ApiError(409, ErrorCodes.INVALID_TRANSITION, 'Only submitted work can be reviewed');

    const latest = await submissionRepository.findLatestByTask(member.workspaceId, id);
    if (latest) {
      await submissionRepository.setReview(String(latest.id), {
        decision: dto.decision,
        ...(dto.note && {note: dto.note}),
        reviewedBy: member.userId as unknown as Types.ObjectId,
        reviewedAt: new Date()
      });
    }
    await record(member, task, dto.decision, dto.decision === 'sent_back' ? {note: dto.note} : undefined);
    return {task: await detailOf(task, member.workspaceId)};
  },

  async list(workspaceId: string) {
    const tasks = await taskRepository.listSubmitted(workspaceId);
    const [latest, boards, names] = await Promise.all([
      submissionRepository.latestForTasks(workspaceId, tasks.map((t) => String(t.id))),
      boardService.listNames(workspaceId),
      namesFor(tasks.map((t) => String(t.assigneeId)))
    ]);
    const boardName = new Map(boards.map((b) => [b.id, b.name]));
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
        assigneeName: names.get(String(t.assigneeId)) ?? 'Unknown',
        dueDate: t.dueDate ? toDateOnly(t.dueDate) : null,
        submissionId: String(s.id),
        submittedAt: s.createdAt,
        summary: s.summary,
        attachmentNames: s.attachments.map((a) => a.name),
        attachmentCount: s.attachments.length
      }));
  }
};
