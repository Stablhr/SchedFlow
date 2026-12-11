import {UserDocument, UserModel} from '../models/User.model';

export const userRepository = {
  findByEmail: (email: string) =>
    UserModel.findOne({email: email.toLowerCase()}).exec(),

  findById: (id: string) => UserModel.findById(id).exec(),

  listActiveEmployees: (workspaceId: string) =>
    UserModel.find({workspaceId, role: 'employee', status: 'active'}).sort({firstName: 1}).exec(),

  listEmployees: (workspaceId: string) =>
    UserModel.find({workspaceId, role: 'employee'}).sort({firstName: 1, lastName: 1}).exec(),

  // Atomic and scoped: only an employee of this workspace matches (never a manager or the caller), so a racing leave can't strand a deactivated account.
  setStatus: (id: string, workspaceId: string, status: 'active' | 'deactivated') =>
    UserModel.findOneAndUpdate({_id: id, workspaceId, role: 'employee'}, {status}, {new: true}).exec(),

  findActiveEmployee: (id: string, workspaceId: string) =>
    UserModel.findOne({_id: id, workspaceId, role: 'employee', status: 'active'}).exec(),

  listPendingJoinRequests: (workspaceId: string) =>
    UserModel.find({
      role: 'employee',
      workspaceId: null,
      status: 'active',
      'joinRequest.workspaceId': workspaceId,
      'joinRequest.declinedAt': null
    })
      .sort({'joinRequest.requestedAt': 1})
      .exec(),

  setJoinRequest: (userId: string, workspaceId: string, requestedAt: Date) =>
    UserModel.findOneAndUpdate(
      {_id: userId, role: 'employee', workspaceId: null, status: 'active'},
      {$set: {joinRequest: {workspaceId, requestedAt, declinedAt: null}}}
    ).exec(),

  clearJoinRequest: (userId: string) =>
    UserModel.updateOne({_id: userId}, {$unset: {joinRequest: 1}}).exec(),

  // Atomic: the whole precondition is in the filter, so racing clicks can't both win.
  resolveJoinRequest: (userId: string, workspaceId: string, action: 'approve' | 'decline') =>
    UserModel.findOneAndUpdate(
      {
        _id: userId,
        role: 'employee',
        workspaceId: null,
        status: 'active',
        'joinRequest.workspaceId': workspaceId,
        'joinRequest.declinedAt': null
      },
      action === 'approve'
        ? {$set: {workspaceId}, $unset: {joinRequest: 1}}
        : {$set: {'joinRequest.declinedAt': new Date()}}
    ).exec(),

  // Atomic: only a workspace-less active employee can join.
  joinViaInvite: (userId: string, workspaceId: string) =>
    UserModel.findOneAndUpdate(
      {_id: userId, role: 'employee', workspaceId: null, status: 'active'},
      {$set: {workspaceId}, $unset: {joinRequest: 1}}
    ).exec(),

  leaveWorkspace: (userId: string) =>
    UserModel.updateOne({_id: userId, role: 'employee', status: 'active'}, {$set: {workspaceId: null}}).exec(),

  listAll: () => UserModel.find({}).exec(),

  create: (data: Partial<UserDocument>) => UserModel.create(data),

  updateProfile: (
    userId: string,
    data: Partial<
      Pick<
        UserDocument,
        'firstName' | 'lastName' | 'username' | 'email'
      >
    >
  ) => UserModel.updateOne({_id: userId}, data).exec(),

  updatePassword: (userId: string, passwordHash: string) =>
    UserModel.updateOne({_id: userId}, {passwordHash}).exec(),

  setVerificationCode: (email: string, code: string, expiry: Date) =>
    UserModel.updateOne(
      {email: email.toLowerCase()},
      {verificationCode: code, verificationExpiry: expiry}
    ).exec(),

  clearVerificationCode: (email: string) =>
    UserModel.updateOne(
      {email: email.toLowerCase()},
      {verificationCode: null, verificationExpiry: null}
    ).exec(),

  setResetCode: (email: string, code: string, expiry: Date) =>
    UserModel.updateOne(
      {email: email.toLowerCase()},
      {resetCode: code, resetExpiry: expiry}
    ).exec(),

  clearResetCode: (email: string) =>
    UserModel.updateOne(
      {email: email.toLowerCase()},
      {resetCode: null, resetExpiry: null}
    ).exec(),

  markVerified: (email: string) =>
    UserModel.updateOne(
      {email: email.toLowerCase()},
      {isVerified: true, verificationCode: null, verificationExpiry: null}
    ).exec()
};