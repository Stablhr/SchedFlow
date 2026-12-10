import {Router, Request, Response, NextFunction} from 'express';
import {inviteController} from '../controllers/invite.controller';
import {validate} from '../middleware/validation';
import {createInviteDto, inviteTokenDto, acceptInviteDto} from '../dtos/invite.dto';
import {inviteManageLimiter, invitePublicLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';

// Signed-in user account, no workspace needed (so no loadMember).
const requireUserAccount = (req: Request, _res: Response, next: NextFunction) =>
  req.auth?.type === 'user'
    ? next()
    : next(new ApiError(403, ErrorCodes.FORBIDDEN, 'User account required'));

const router = Router();
const manager = [inviteManageLimiter, requireAuth, loadMember, requireRole('manager')];

router.post('/lookup', invitePublicLimiter, validate(inviteTokenDto), inviteController.lookup);
router.post('/accept', invitePublicLimiter, validate(acceptInviteDto), inviteController.accept);

router.post(
  '/join',
  invitePublicLimiter,
  requireAuth,
  requireUserAccount,
  validate(inviteTokenDto),
  inviteController.join
);

router.post('/', ...manager, validate(createInviteDto), inviteController.create);
router.get('/', ...manager, inviteController.list);
router.delete('/:id', ...manager, inviteController.revoke);

export default router;
