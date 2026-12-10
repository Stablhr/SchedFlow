import {Router} from 'express';
import {joinController} from '../controllers/join.controller';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/join-code', joinController.getCode);
router.post('/join-code/reset', joinController.resetCode);
router.get('/join-requests', joinController.listRequests);
router.post('/join-requests/:userId/approve', joinController.approve);
router.post('/join-requests/:userId/decline', joinController.decline);

export default router;
