import {Router} from 'express';
import {joinController} from '../controllers/join.controller';
import {joinDto} from '../dtos/join.dto';
import {requireAuth, requireUser} from '../middleware/auth';
import {joinLimiter, workspaceLimiter} from '../middleware/rateLimit';
import {validate} from '../middleware/validation';

const router = Router();
router.use(workspaceLimiter, requireAuth, requireUser);

router.get('/', joinController.status);
router.post('/', joinLimiter, validate(joinDto), joinController.request);
router.delete('/', joinController.cancel);
router.post('/leave', joinController.leave);

export default router;
