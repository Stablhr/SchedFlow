import {Types} from 'mongoose';
import {WorkspaceModel} from '../models/Workspace.model';

export const workspaceRepository = {
  create: (data: {_id?: Types.ObjectId; name: string; ownerId: Types.ObjectId}) =>
    WorkspaceModel.create(data),

  findById: (id: string) => WorkspaceModel.findById(id).exec(),

  deleteById: (id: string) => WorkspaceModel.deleteOne({_id: id}).exec()
};
