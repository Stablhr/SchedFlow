import bcrypt from 'bcrypt';
import {createHash, randomBytes} from 'crypto';
import {isValidObjectId, Types} from 'mongoose';
import {inviteRepository} from '../repositories/invite.repository';
import {userRepository} from '../repositories/user.repository';
import {workspaceRepository} from '../repositories/workspace.repository';
import {emailService} from './email.service';
import {inviteEmailTemplate} from '../templates/inviteEmail';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import {env} from '../config/env';
import type {InviteDocument} from '../models/Invite.model';
import type {Role} from '../models/User.model';

// Mongoose casts the id strings on save.
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

const toView = (i: InviteDocument) => ({
  id: String(i.id),
  email: i.email,
  firstName: i.firstName,
  lastName: i.lastName,
  expiresAt: i.expiresAt
});

const invalid = () => new ApiError(400, ErrorCodes.INVITE_INVALID, 'Invite is invalid');

// Resolves a usable invite (and its workspace) from a raw token, or throws.
async function resolve(token: string) {
  const invite = await inviteRepository.findByTokenHash(hashToken(token));
  if (!invite || invite.revokedAt || invite.acceptedAt) throw invalid();
  if (invite.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(410, ErrorCodes.INVITE_EXPIRED, 'Invite has expired');
  }
  const workspace = await workspaceRepository.findById(String(invite.workspaceId));
  if (!workspace) throw invalid();
  return {invite, workspace};
}

export const inviteService = {
  async create(
    member: {userId: string; role: Role; workspaceId: string},
    data: {email: string; firstName: string; lastName: string}
  ) {
    const email = data.email.trim().toLowerCase();

    const account = await userRepository.findByEmail(email);
    if (account && String(account.workspaceId) === member.workspaceId) {
      throw new ApiError(409, ErrorCodes.ALREADY_MEMBER, 'Already a member of this workspace');
    }
    const existing = await inviteRepository.findPendingByEmail(email);
    if (existing && String(existing.workspaceId) !== member.workspaceId) {
      throw new ApiError(409, ErrorCodes.ALREADY_INVITED, 'Email already has a pending invite');
    }
    const workspace = await workspaceRepository.findById(member.workspaceId);
    if (!workspace) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Workspace not found');

    if (existing) await inviteRepository.revoke(String(existing.id));

    const rawToken = randomBytes(32).toString('hex');
    const invite = await inviteRepository.create({
      workspaceId: member.workspaceId as unknown as Types.ObjectId,
      email,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      invitedBy: member.userId as unknown as Types.ObjectId
    });

    const tpl = inviteEmailTemplate({
      workspaceName: workspace.name,
      recipientName: invite.firstName,
      link: `${env.APP_URL}/accept-invite?token=${rawToken}`
    });
    try {
      await emailService.sendEmail({to: email, subject: tpl.subject, text: tpl.text, html: tpl.html});
    } catch (err) {
      await inviteRepository.deleteById(String(invite.id));
      throw err;
    }
    return toView(invite);
  },

  async listPending(workspaceId: string) {
    return (await inviteRepository.listPending(workspaceId)).map(toView);
  },

  async revoke(workspaceId: string, inviteId: string) {
    // A malformed id would make Mongoose throw a CastError (500); it can never match.
    if (!isValidObjectId(inviteId)) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Invite not found');
    const invite = await inviteRepository.findByIdInWorkspace(inviteId, workspaceId);
    if (!invite) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Invite not found');
    await inviteRepository.revoke(String(invite.id));
  },

  async lookup(token: string) {
    const {invite, workspace} = await resolve(token);
    const hasAccount = !!(await userRepository.findByEmail(invite.email));
    return {email: invite.email, firstName: invite.firstName, workspaceName: workspace.name, hasAccount};
  },

  async join(userId: string, token: string) {
    const {invite, workspace} = await resolve(token);
    const user = await userRepository.findById(userId);
    if (!user) throw new ApiError(401, ErrorCodes.UNAUTHORIZED, 'Not authenticated');
    if (user.status === 'deactivated') {
      throw new ApiError(403, ErrorCodes.ACCOUNT_DEACTIVATED, 'Account is deactivated');
    }
    if (user.email.toLowerCase() !== invite.email) {
      throw new ApiError(403, ErrorCodes.INVITE_WRONG_ACCOUNT, 'This invite was sent to a different account');
    }
    const joined = await userRepository.joinViaInvite(userId, String(invite.workspaceId));
    if (!joined) {
      throw new ApiError(409, ErrorCodes.LEAVE_WORKSPACE_FIRST, 'Leave your current workspace first');
    }
    await inviteRepository.markAccepted(String(invite.id));
    await inviteRepository.revokePendingByEmail(invite.email, String(invite.id));
    return {workspaceName: workspace.name};
  },

  async accept(token: string, password: string) {
    const {invite} = await resolve(token);
    // Existing accounts use POST /invites/join; keep the invite pending.
    if (await userRepository.findByEmail(invite.email)) {
      throw new ApiError(409, ErrorCodes.EMAIL_EXISTS, 'Email already exists');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    try {
      await userRepository.create({
        email: invite.email,
        firstName: invite.firstName,
        lastName: invite.lastName,
        passwordHash,
        role: 'employee',
        workspaceId: invite.workspaceId,
        isVerified: true,
        status: 'active'
      });
    } catch (err) {
      if ((err as {code?: number}).code === 11000) {
        throw new ApiError(409, ErrorCodes.EMAIL_EXISTS, 'Email already exists');
      }
      throw err;
    }
    await inviteRepository.markAccepted(String(invite.id));
    await inviteRepository.revokePendingByEmail(invite.email, String(invite.id));
    return {email: invite.email};
  }
};
