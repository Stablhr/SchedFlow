import {Router} from 'express';
import {myController} from '../controllers/my.controller';
import {submissionController} from '../controllers/submission.controller';
import {validate} from '../middleware/validation';
import {createOwnTaskDto, setStatusDto, tickChecklistDto} from '../dtos/task.dto';
import {submitWorkDto} from '../dtos/submission.dto';
import {uploadLimiter, workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('employee'));

router.get('/boards', myController.boards);
router.get('/tasks', myController.list);
router.post('/tasks', validate(createOwnTaskDto), myController.create);
router.get('/tasks/:id', myController.get);
router.post('/tasks/:id/status', validate(setStatusDto), myController.setStatus);
router.post('/tasks/:id/checklist/:index', validate(tickChecklistDto), myController.tick);
// shortcut: files uploaded but never submitted stay in Cloudinary, add a cleanup job if storage grows
router.post('/tasks/:id/uploads', uploadLimiter, submissionController.signUpload);
router.post('/tasks/:id/submissions', validate(submitWorkDto), submissionController.submit);

export default router;
