import {Router} from 'express';
import {memberController} from '../controllers/member.controller';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/', memberController.list);
router.get('/team', memberController.team);
router.post('/:id/deactivate', memberController.deactivate);
router.post('/:id/reactivate', memberController.reactivate);

export default router;
