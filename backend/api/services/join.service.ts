import {randomInt} from 'crypto';
import {isValidObjectId, Types} from 'mongoose';
import {userRepository} from '../repositories/user.repository';
import {inviteRepository} from '../repositories/invite.repository';
import {workspaceRepository} from '../repositories/workspace.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = new RegExp(`^[${ALPHABET}]{6}$`);

const isDuplicateKey = (e: unknown) => (e as {code?: number})?.code === 11000;

// Retries on a unique-index collision (max 5 tries).
async function withUniqueCode<T>(fn: (code: string) => Promise<T>): Promise<T> {
  for (let i = 0; i < 5; i++) {
    try {
      return await fn(joinService.generateCode());
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
    }
  }
  throw new ApiError(500, ErrorCodes.INTERNAL_ERROR, 'Could not generate a join code');
}

async function loadAccount(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new ApiError(401, ErrorCodes.UNAUTHORIZED, 'Not authenticated');
  if (user.status === 'deactivated') {
    throw new ApiError(403, ErrorCodes.ACCOUNT_DEACTIVATED, 'Account is deactivated');
  }
  return user;
}

const notFound = () => new ApiError(404, ErrorCodes.NOT_FOUND, 'Join request not found');

export const joinService = {
  generateCode(): string {
    return Array.from({length: 6}, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  },

  normaliseCode: (input: string): string => input.toUpperCase().replace(/[^A-Z0-9]/g, ''),

  createWorkspaceWithCode: (data: {_id: Types.ObjectId; name: string; ownerId: Types.ObjectId}) =>
    withUniqueCode((joinCode) => workspaceRepository.create({...data, joinCode})),

  // Employee side
  async status(userId: string) {
    const user = await loadAccount(userId);
    if (user.role === 'manager' || user.workspaceId) return {request: null, inWorkspace: true};
    if (!user.joinRequest) return {request: null, inWorkspace: false};
    const ws = await workspaceRepository.findById(String(user.joinRequest.workspaceId));
    if (!ws) return {request: null, inWorkspace: false};
    return {
      request: {
        workspaceName: ws.name,
        requestedAt: user.joinRequest.requestedAt,
        declined: !!user.joinRequest.declinedAt
      },
      inWorkspace: false
    };
  },

  async requestJoin(userId: string, rawCode: string) {
    const user = await loadAccount(userId);
    if (user.role === 'manager' || user.workspaceId) {
      throw new ApiError(409, ErrorCodes.LEAVE_WORKSPACE_FIRST, 'Leave your current workspace first');
    }
    const code = joinService.normaliseCode(rawCode);
    const ws = CODE_RE.test(code) ? await workspaceRepository.findByJoinCode(code) : null;
    if (!ws) throw new ApiError(404, ErrorCodes.JOIN_CODE_INVALID, 'Join code not found');

    const requestedAt = new Date();
    const saved = await userRepository.setJoinRequest(userId, String(ws.id), requestedAt);
    if (!saved) {
      throw new ApiError(409, ErrorCodes.LEAVE_WORKSPACE_FIRST, 'Leave your current workspace first');
    }
    return {request: {workspaceName: ws.name, requestedAt, declined: false}};
  },

  async cancel(userId: string) {
    await userRepository.clearJoinRequest(userId);
  },

  async leave(userId: string) {
    const user = await loadAccount(userId);
    if (user.role === 'manager') {
      throw new ApiError(403, ErrorCodes.FORBIDDEN, 'Leaders cannot leave their workspace');
    }
    await userRepository.leaveWorkspace(userId);
  },

  // Leader side
  async getJoinCode(workspaceId: string) {
    const ws = await workspaceRepository.findById(workspaceId);
    if (!ws) throw new ApiError(404, ErrorCodes.NOT_FOUND, 'Workspace not found');
    if (ws.joinCode) return {code: ws.joinCode};
    const code = await withUniqueCode(async (c) => {
      const res = await workspaceRepository.setJoinCodeIfMissing(workspaceId, c);
      return res.matchedCount ? c : null;
    });
    if (code) return {code};
    // Another request set it first: return the stored one.
    const fresh = await workspaceRepository.findById(workspaceId);
    return {code: fresh!.joinCode!};
  },

  async resetJoinCode(workspaceId: string) {
    const code = await withUniqueCode(async (c) => {
      await workspaceRepository.setJoinCode(workspaceId, c);
      return c;
    });
    return {code};
  },

  async listRequests(workspaceId: string) {
    const users = await userRepository.listPendingJoinRequests(workspaceId);
    return {
      requests: users.map((u) => ({
        userId: String(u.id),
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        requestedAt: u.joinRequest!.requestedAt
      }))
    };
  },

  async resolve(workspaceId: string, userId: string, action: 'approve' | 'decline') {
    if (!isValidObjectId(userId)) throw notFound();
    const updated = await userRepository.resolveJoinRequest(userId, workspaceId, action);
    if (!updated) throw notFound();
    if (action === 'approve') await inviteRepository.revokePendingByEmail(updated.email);
  }
};
