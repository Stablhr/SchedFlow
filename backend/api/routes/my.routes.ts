import {Router} from 'express';
import {myController} from '../controllers/my.controller';
import {validate} from '../middleware/validation';
import {createOwnTaskDto} from '../dtos/task.dto';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('employee'));

router.get('/boards', myController.boards);
router.get('/tasks', myController.list);
router.post('/tasks', validate(createOwnTaskDto), myController.create);
router.get('/tasks/:id', myController.get);

export default router;
