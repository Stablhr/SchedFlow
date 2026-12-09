import {Request, Response, NextFunction} from 'express';
import {userRepository} from '../repositories/user.repository';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import type {Role} from '../models/User.model';

declare global {
  namespace Express {
    interface Request {
      member?: {userId: string; role: Role; workspaceId: string};
    }
  }
}

// Use after requireAuth. Loads the user fresh so deactivation/role changes apply immediately.
export async function loadMember(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.auth) {
      throw new ApiError(401, ErrorCodes.UNAUTHORIZED, 'Not authenticated');
    }
    if (req.auth.type !== 'user') {
      throw new ApiError(403, ErrorCodes.FORBIDDEN, 'Workspace member access required');
    }

    const user = await userRepository.findById(req.auth.userId);
    if (!user) {
      throw new ApiError(401, ErrorCodes.UNAUTHORIZED, 'Not authenticated');
    }
    if (user.status === 'deactivated') {
      throw new ApiError(403, ErrorCodes.ACCOUNT_DEACTIVATED, 'Account is deactivated');
    }
    if (!user.workspaceId) {
      throw new ApiError(403, ErrorCodes.NO_WORKSPACE, 'User has no workspace');
    }

    req.member = {
      userId: String(user.id),
      role: user.role,
      workspaceId: String(user.workspaceId)
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(role: Role) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.member?.role !== role) {
      return next(new ApiError(403, ErrorCodes.FORBIDDEN, `${role} access required`));
    }
    next();
  };
}
