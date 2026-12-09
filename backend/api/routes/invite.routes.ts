import {Router} from 'express';
import {inviteController} from '../controllers/invite.controller';
import {validate} from '../middleware/validation';
import {createInviteDto, inviteTokenDto, acceptInviteDto} from '../dtos/invite.dto';
import {authLimiter, authActionLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
const manager = [authActionLimiter, requireAuth, loadMember, requireRole('manager')];

router.post('/lookup', authLimiter, validate(inviteTokenDto), inviteController.lookup);
router.post('/accept', authLimiter, validate(acceptInviteDto), inviteController.accept);

router.post('/', ...manager, validate(createInviteDto), inviteController.create);
router.get('/', ...manager, inviteController.list);
router.delete('/:id', ...manager, inviteController.revoke);

export default router;
