import {Types} from 'mongoose';
import {TaskDocument, TaskModel} from '../models/Task.model';

export const taskRepository = {
  create: (data: Partial<TaskDocument>) => TaskModel.create(data),

  listActiveByBoard: (workspaceId: string, boardId: string) =>
    TaskModel.find({workspaceId, boardId, archivedAt: null}).sort({createdAt: -1}).exec(),

  listActiveByAssignee: (workspaceId: string, assigneeId: string) =>
    TaskModel.find({workspaceId, assigneeId, archivedAt: null}).sort({createdAt: -1}).exec(),

  save: (task: TaskDocument) => task.save(),

  // Atomic in_progress -> submitted: of two racing submits only one gets the task back, the other gets null.
  claimSubmit: (id: string, workspaceId: string, assigneeId: string) => {
    const now = new Date();
    return TaskModel.findOneAndUpdate(
      {_id: id, workspaceId, assigneeId, archivedAt: null, status: 'in_progress'},
      {$set: {status: 'submitted', submittedAt: now, lastActivityAt: now}},
      {new: true}
    ).exec();
  },

  // shortcut: newest 100 submitted tasks only, page the list if a workspace ever has more waiting.
  listSubmitted: (workspaceId: string) =>
    TaskModel.find({workspaceId, archivedAt: null, status: 'submitted'}).sort({submittedAt: -1}).limit(100).exec(),

  // Atomic submitted -> verified | in_progress: of two racing reviews only one gets the task back, the other gets null.
  claimReview: (id: string, workspaceId: string, decision: 'verified' | 'sent_back', reviewerId: string, now = new Date()) => {
    const update =
      decision === 'verified'
        ? {$set: {status: 'verified', verifiedAt: now, verifiedBy: reviewerId, lastActivityAt: now}}
        : {$set: {status: 'in_progress', lastActivityAt: now}, $unset: {verifiedAt: 1, verifiedBy: 1}};
    return TaskModel.findOneAndUpdate({_id: id, workspaceId, archivedAt: null, status: 'submitted'}, update, {new: true}).exec();
  },

  // Undo a claimReview whose review could not be saved. `from` is the status the claim set.
  unclaimReview: (id: string, workspaceId: string, from: 'verified' | 'in_progress') =>
    TaskModel.updateOne({_id: id, workspaceId, status: from}, {$set: {status: 'submitted'}, $unset: {verifiedAt: 1, verifiedBy: 1}}).exec(),

  // Undo a claim whose submission could not be saved, so the employee can retry.
  unclaimSubmit: (id: string) =>
    TaskModel.updateOne({_id: id, status: 'submitted'}, {$set: {status: 'in_progress'}, $unset: {submittedAt: 1}}).exec(),

  // Includes archived tasks.
  findInWorkspace: (id: string, workspaceId: string) => TaskModel.findOne({_id: id, workspaceId}).exec(),

  // Map<boardId, number of unarchived tasks>
  async countActiveByBoards(workspaceId: string) {
    const rows = await TaskModel.aggregate<{_id: Types.ObjectId; n: number}>([
      {$match: {workspaceId: new Types.ObjectId(workspaceId), archivedAt: null}},
      {$group: {_id: '$boardId', n: {$sum: 1}}}
    ]);
    return new Map(rows.map((r) => [String(r._id), r.n]));
  },

  // Returns the ids it archived so the caller can write their history.
  async archiveAllInBoard(boardId: string) {
    const ids = (await TaskModel.find({boardId, archivedAt: null}).select('_id').lean().exec()).map((t) => String(t._id));
    if (ids.length) await TaskModel.updateMany({_id: {$in: ids}}, {archivedAt: new Date()}).exec();
    return ids;
  }
};
