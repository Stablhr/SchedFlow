import {Types} from 'mongoose';
import {TaskDocument, TaskModel} from '../models/Task.model';

export const taskRepository = {
  create: (data: Partial<TaskDocument>) => TaskModel.create(data),

  listActiveByBoard: (workspaceId: string, boardId: string) =>
    TaskModel.find({workspaceId, boardId, archivedAt: null}).sort({createdAt: -1}).exec(),

  listActiveByAssignee: (workspaceId: string, assigneeId: string) =>
    TaskModel.find({workspaceId, assigneeId, archivedAt: null}).sort({createdAt: -1}).exec(),

  save: (task: TaskDocument) => task.save(),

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
