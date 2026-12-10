import {Types} from 'mongoose';
import {WorkspaceModel} from '../models/Workspace.model';

export const workspaceRepository = {
  create: (data: {_id?: Types.ObjectId; name: string; ownerId: Types.ObjectId; joinCode?: string}) =>
    WorkspaceModel.create(data),

  findById: (id: string) => WorkspaceModel.findById(id).exec(),

  findByJoinCode: (joinCode: string) => WorkspaceModel.findOne({joinCode}).exec(),

  setJoinCode: (id: string, joinCode: string) =>
    WorkspaceModel.updateOne({_id: id}, {joinCode}).exec(),

  deleteById: (id: string) => WorkspaceModel.deleteOne({_id: id}).exec()
};
