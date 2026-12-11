import {Router} from 'express';
import {reportController} from '../controllers/report.controller';
import {overviewQueryDto} from '../dtos/overview.dto';
import {validate} from '../middleware/validation';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/', validate(overviewQueryDto, 'query'), reportController.get);

export default router;
