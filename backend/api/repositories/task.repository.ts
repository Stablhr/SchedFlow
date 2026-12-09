import {Types} from 'mongoose';
import {TaskModel} from '../models/Task.model';

export const taskRepository = {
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
