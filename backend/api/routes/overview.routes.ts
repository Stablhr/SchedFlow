import {Router} from 'express';
import {overviewController} from '../controllers/overview.controller';
import {overviewQueryDto} from '../dtos/overview.dto';
import {validate} from '../middleware/validation';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/', validate(overviewQueryDto, 'query'), overviewController.get);

export default router;
