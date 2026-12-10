import {Router} from 'express';
import {submissionController} from '../controllers/submission.controller';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember} from '../middleware/member';

// Both roles; the service decides who may open which file.
const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember);

router.get('/:id/attachments/:index/url', submissionController.attachmentUrl);

export default router;
