import {Router, Request, Response, NextFunction} from 'express';
import {joinController} from '../controllers/join.controller';
import {joinDto} from '../dtos/join.dto';
import {requireAuth} from '../middleware/auth';
import {joinLimiter, workspaceLimiter} from '../middleware/rateLimit';
import {validate} from '../middleware/validation';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';

// Signed-in user account, no workspace needed (so no loadMember).
const requireUser = (req: Request, _res: Response, next: NextFunction) =>
  req.auth?.type === 'user'
    ? next()
    : next(new ApiError(403, ErrorCodes.FORBIDDEN, 'User account required'));

const router = Router();
router.use(workspaceLimiter, requireAuth, requireUser);

router.get('/', joinController.status);
router.post('/', joinLimiter, validate(joinDto), joinController.request);
router.delete('/', joinController.cancel);
router.post('/leave', joinController.leave);

export default router;
