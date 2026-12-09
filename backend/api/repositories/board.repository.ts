import {BoardDocument, BoardModel} from '../models/Board.model';

export const boardRepository = {
  listActive: (workspaceId: string) =>
    BoardModel.find({workspaceId, archivedAt: null}).sort({createdAt: 1}).exec(),

  create: (data: Partial<BoardDocument>) => BoardModel.create(data),

  findActiveInWorkspace: (id: string, workspaceId: string) =>
    BoardModel.findOne({_id: id, workspaceId, archivedAt: null}).exec(),

  // Includes archived boards (task detail of an archived task still names its board).
  findInWorkspace: (id: string, workspaceId: string) => BoardModel.findOne({_id: id, workspaceId}).exec(),

  update: (id: string, patch: {name?: string; description?: string}) =>
    BoardModel.findByIdAndUpdate(id, patch, {new: true}).exec(),

  archive: (id: string) => BoardModel.updateOne({_id: id}, {archivedAt: new Date()}).exec()
};
