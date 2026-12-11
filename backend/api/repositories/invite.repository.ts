import {InviteDocument, InviteModel} from '../models/Invite.model';

const pending = () => ({acceptedAt: null, revokedAt: null, expiresAt: {$gt: new Date()}});

export const inviteRepository = {
  create: (data: Partial<InviteDocument>) => InviteModel.create(data),

  findByTokenHash: (tokenHash: string) => InviteModel.findOne({tokenHash}).exec(),

  findPendingByEmail: (email: string) =>
    InviteModel.findOne({email: email.toLowerCase(), ...pending()}).exec(),

  findByIdInWorkspace: (id: string, workspaceId: string) =>
    InviteModel.findOne({_id: id, workspaceId}).exec(),

  listPending: (workspaceId: string) =>
    InviteModel.find({workspaceId, ...pending()}).sort({createdAt: -1}).exec(),

  revoke: (id: string) => InviteModel.updateOne({_id: id}, {revokedAt: new Date()}).exec(),

  revokePendingByEmail: (email: string, exceptId?: string) =>
    InviteModel.updateMany(
      {email: email.toLowerCase(), ...pending(), ...(exceptId ? {_id: {$ne: exceptId}} : {})},
      {revokedAt: new Date()}
    ).exec(),

  markAccepted: (id: string) => InviteModel.updateOne({_id: id}, {acceptedAt: new Date()}).exec(),

  deleteById: (id: string) => InviteModel.deleteOne({_id: id}).exec()
};
