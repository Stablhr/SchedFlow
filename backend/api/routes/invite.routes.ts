import {Router} from 'express';
import {inviteController} from '../controllers/invite.controller';
import {validate} from '../middleware/validation';
import {createInviteDto, inviteTokenDto, acceptInviteDto} from '../dtos/invite.dto';
import {inviteManageLimiter, invitePublicLimiter} from '../middleware/rateLimit';
import {requireAuth, requireUser} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
const manager = [inviteManageLimiter, requireAuth, loadMember, requireRole('manager')];

router.post('/lookup', invitePublicLimiter, validate(inviteTokenDto), inviteController.lookup);
router.post('/accept', invitePublicLimiter, validate(acceptInviteDto), inviteController.accept);

router.post(
  '/join',
  invitePublicLimiter,
  requireAuth,
  requireUser,
  validate(inviteTokenDto),
  inviteController.join
);

router.post('/', ...manager, validate(createInviteDto), inviteController.create);
router.get('/', ...manager, inviteController.list);
router.delete('/:id', ...manager, inviteController.revoke);

export default router;
