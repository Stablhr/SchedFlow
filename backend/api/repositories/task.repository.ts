import {Types} from 'mongoose';
import {TaskDocument, TaskModel} from '../models/Task.model';

export const taskRepository = {
  create: (data: Partial<TaskDocument>) => TaskModel.create(data),

  listActiveByBoard: (workspaceId: string, boardId: string) =>
    TaskModel.find({workspaceId, boardId, archivedAt: null}).sort({createdAt: -1}).exec(),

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

  archiveAllInBoard: (boardId: string) =>
    TaskModel.updateMany({boardId, archivedAt: null}, {archivedAt: new Date()}).exec()
};
