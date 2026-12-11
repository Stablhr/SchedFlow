import {Router} from 'express';
import {reviewController} from '../controllers/review.controller';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/', reviewController.list);

export default router;
