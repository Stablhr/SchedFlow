import {isValidObjectId, Types} from 'mongoose';
import {boardRepository} from '../repositories/board.repository';
import {taskRepository} from '../repositories/task.repository';
import {userRepository} from '../repositories/user.repository';
import {activityRepository} from '../repositories/activity.repository';
import {submissionRepository} from '../repositories/submission.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import {fromDateOnly, toDateOnly} from '../utils/dateOnly';
import type {TaskDocument} from '../models/Task.model';
import type {ActivityType} from '../models/ActivityEvent.model';
import type {SubmissionDocument} from '../models/Submission.model';
import type {CreateTaskInput, SetStatusInput, UpdateTaskInput} from '../dtos/task.dto';

export type Names = Map<string, {name: string; active: boolean}>;
const fullName = (u: {firstName: string; lastName: string}) => `${u.firstName} ${u.lastName}`;

// One user lookup per distinct id. Unknown users (deleted) show as "Unknown".
// active = still an active employee of this workspace (else their open tasks need reassigning).
export async function namesFor(ids: string[], workspaceId: string): Promise<Names> {
  const unique = [...new Set(ids)];
  const users = await Promise.all(unique.map((id) => userRepository.findById(id)));
  return new Map(
    unique.map((id, i) => {
      const u = users[i];
      return [id, u ? {name: fullName(u), active: u.role === 'employee' && u.status === 'active' && String(u.workspaceId) === workspaceId} : {name: 'Unknown', active: false}];
    })
  );
}

export const toSummary = (t: TaskDocument, names: Names) => ({
  id: String(t.id),
  boardId: String(t.boardId),
  title: t.title,
  priority: t.priority,
  status: t.status,
  dueDate: t.dueDate ? toDateOnly(t.dueDate) : null,
  assignee: {
    id: String(t.assigneeId),
    name: names.get(String(t.assigneeId))?.name ?? 'Unknown',
    needsReassigning: t.status !== 'verified' && !t.archivedAt && !names.get(String(t.assigneeId))?.active
  },
  progress: {done: t.checklist.filter((c) => c.done).length, total: t.checklist.length},
  selfAdded: String(t.createdBy) === String(t.assigneeId),
  lastActivityAt: t.lastActivityAt
});

const toDetail = (t: TaskDocument, names: Names, board: {id: string; name: string}) => ({
  ...toSummary(t, names),
  description: t.description,
  blockedReason: t.blockedReason ?? null,
  checklist: t.checklist.map((c) => ({text: c.text, done: c.done})),
  attachmentRequired: t.attachmentRequired,
  board,
  archivedAt: t.archivedAt
});

// publicId stays server-side; files are fetched by index through a signed link.
const toSubmission = (s: SubmissionDocument, names: Names) => ({
  id: String(s.id),
  summary: s.summary,
  createdAt: s.createdAt,
  attachments: s.attachments.map((a) => ({name: a.name, size: a.size, format: a.format})),
  review: s.review
    ? {decision: s.review.decision, note: s.review.note ?? null, reviewedAt: s.review.reviewedAt, reviewerName: names.get(String(s.review.reviewedBy))?.name ?? 'Unknown'}
    : null
});

export type Member = {userId: string; workspaceId: string};

// Loads a task in the member's workspace that is still editable.
async function findOpen(member: Member, id: string) {
  const task = isValidObjectId(id) ? await taskRepository.findInWorkspace(id, member.workspaceId) : null;
  if (!task) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Task not found');
  if (task.archivedAt) throw new ApiError(409, ErrorCodes.TASK_ARCHIVED, 'Task is archived');
  return task;
}

// Employee mutations: my own unarchived task (else 404), still open for work (else 409).
export async function findMineOpen(member: Member, id: string) {
  const task = isValidObjectId(id) ? await taskRepository.findInWorkspace(id, member.workspaceId) : null;
  if (!task || String(task.assigneeId) !== member.userId || task.archivedAt) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Task not found');
  if (task.status === 'submitted' || task.status === 'verified') throw new ApiError(409, ErrorCodes.INVALID_TRANSITION, `Task is already ${task.status}`);
  return task;
}

export async function detailOf(task: TaskDocument, workspaceId: string) {
  const board = await boardRepository.findInWorkspace(String(task.boardId), workspaceId);
  const names = await namesFor([String(task.assigneeId)], workspaceId);
  return toDetail(task, names, {id: String(task.boardId), name: board?.name ?? ''});
}

export const record = (member: Member, task: TaskDocument, type: ActivityType, meta?: Record<string, unknown>) =>
  activityRepository.create({
    workspaceId: member.workspaceId as unknown as Types.ObjectId,
    taskId: task.id as Types.ObjectId,
    actorId: member.userId as unknown as Types.ObjectId,
    type,
    meta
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
    return toSummary(task, new Map([[dto.assigneeId, {name: fullName(assignee), active: true}]]));
  },

  async listByBoard(workspaceId: string, boardId: string) {
    const board = isValidObjectId(boardId) ? await boardRepository.findActiveInWorkspace(boardId, workspaceId) : null;
    if (!board) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Board not found');
    const tasks = await taskRepository.listActiveByBoard(workspaceId, boardId);
    const names = await namesFor(tasks.map((t) => String(t.assigneeId)), workspaceId);
    return tasks.map((t) => toSummary(t, names));
  },

  // Newest first from the repository; a stable sort keeps that order for equal due dates.
  async listMine(member: Member) {
    const tasks = await taskRepository.listActiveByAssignee(member.workspaceId, member.userId);
    const due = (t: TaskDocument) => (t.dueDate ? t.dueDate.getTime() : Infinity);
    tasks.sort((a, b) => (due(a) === due(b) ? 0 : due(a) < due(b) ? -1 : 1));
    const names = await namesFor([member.userId], member.workspaceId);
    return tasks.map((t) => toSummary(t, names));
  },

  // With assigneeId (employee scope) another person's or an archived task is a 404.
  async get(workspaceId: string, id: string, assigneeId?: string) {
    const task = isValidObjectId(id) ? await taskRepository.findInWorkspace(id, workspaceId) : null;
    if (!task || (assigneeId && (String(task.assigneeId) !== assigneeId || task.archivedAt))) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Task not found');

    const [board, events, submissions] = await Promise.all([
      boardRepository.findInWorkspace(String(task.boardId), workspaceId),
      activityRepository.listByTask(workspaceId, String(task.id)),
      submissionRepository.listByTask(workspaceId, String(task.id))
    ]);
    const names = await namesFor([String(task.assigneeId), ...events.map((e) => String(e.actorId)), ...submissions.flatMap((s) => (s.review ? [String(s.review.reviewedBy)] : []))], workspaceId);
    return {
      task: toDetail(task, names, {id: String(task.boardId), name: board?.name ?? ''}),
      history: events.map((e) => ({
        id: String(e.id),
        type: e.type,
        at: e.at,
        actor: {id: String(e.actorId), name: names.get(String(e.actorId))?.name ?? 'Unknown'},
        meta: e.meta
      })),
      submissions: submissions.map((s) => toSubmission(s, names))
    };
  },

  async update(member: Member, id: string, dto: UpdateTaskInput) {
    const task = await findOpen(member, id);
    // done is server-owned: carry it over from the existing item with the same text (each used once, in order).
    let checklist: {text: string; done: boolean}[] | undefined;
    if (dto.checklist) {
      const pool = task.checklist.map((c) => ({text: c.text, done: c.done}));
      checklist = dto.checklist.map(({text}) => {
        const hit = pool.findIndex((c) => c.text.trim() === text);
        return {text, done: hit >= 0 ? pool.splice(hit, 1)[0].done : false};
      });
    }
    const current: Record<string, unknown> = {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate ? toDateOnly(task.dueDate) : null,
      priority: task.priority,
      checklist: task.checklist.map((c) => ({text: c.text, done: c.done})),
      attachmentRequired: task.attachmentRequired
    };
    const next: Record<string, unknown> = {...dto, ...(checklist && {checklist})};
    const fields = (Object.keys(dto) as (keyof UpdateTaskInput)[]).filter(
      (k) => JSON.stringify(k === 'checklist' ? checklist!.map((c) => c.text) : dto[k]) !== JSON.stringify(k === 'checklist' ? (current[k] as {text: string}[]).map((c) => c.text) : current[k])
    );
    if (fields.length) {
      for (const k of fields) {
        if (k === 'dueDate') task.dueDate = fromDateOnly(dto.dueDate!);
        else (task as unknown as Record<string, unknown>)[k] = next[k];
      }
      task.lastActivityAt = new Date();
      await taskRepository.save(task);
      await record(member, task, 'edited', {fields});
    }
    return {task: await detailOf(task, member.workspaceId)};
  },

  async setStatus(member: Member, id: string, dto: SetStatusInput) {
    const task = await findMineOpen(member, id);
    const reason = dto.status === 'blocked' ? dto.blockedReason : undefined;
    if (task.status !== dto.status || (reason ?? undefined) !== (task.blockedReason ?? undefined)) {
      const from = task.status;
      task.status = dto.status;
      task.blockedReason = reason;
      task.lastActivityAt = new Date();
      await taskRepository.save(task);
      await record(member, task, 'status_changed', {from, to: dto.status, ...(reason && {reason})});
    }
    return {task: await detailOf(task, member.workspaceId)};
  },

  async tickChecklist(member: Member, id: string, index: number, done: boolean) {
    const task = await findMineOpen(member, id);
    const item = Number.isInteger(index) ? task.checklist[index] : undefined;
    if (!item) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Checklist item not found');
    if (item.done !== done) {
      item.done = done;
      task.lastActivityAt = new Date();
      await taskRepository.save(task);
      await record(member, task, 'checklist_updated', {text: item.text, done});
    }
    return {task: await detailOf(task, member.workspaceId)};
  },

  async reassign(member: Member, id: string, assigneeId: string) {
    const task = await findOpen(member, id);
    const assignee = await userRepository.findActiveEmployee(assigneeId, member.workspaceId);
    if (!assignee) throw new ApiError(400, ErrorCodes.INVALID_ASSIGNEE, 'Assignee must be an active employee');
    const from = String(task.assigneeId);
    if (from !== assigneeId) {
      const fromName = (await namesFor([from], member.workspaceId)).get(from)?.name;
      task.assigneeId = assigneeId as unknown as Types.ObjectId;
      task.lastActivityAt = new Date();
      await taskRepository.save(task);
      await record(member, task, 'reassigned', {from, to: assigneeId, fromName, toName: fullName(assignee)});
    }
    return {task: await detailOf(task, member.workspaceId)};
  },

  async archive(member: Member, id: string) {
    const task = await findOpen(member, id);
    task.archivedAt = new Date();
    task.lastActivityAt = task.archivedAt;
    await taskRepository.save(task);
    await record(member, task, 'archived');
  }
};
