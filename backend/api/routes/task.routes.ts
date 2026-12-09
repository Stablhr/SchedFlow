import {Router} from 'express';
import {taskController} from '../controllers/task.controller';
import {validate} from '../middleware/validation';
import {createTaskDto, listTasksQueryDto} from '../dtos/task.dto';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.post('/', validate(createTaskDto), taskController.create);
router.get('/', validate(listTasksQueryDto, 'query'), taskController.list);
router.get('/:id', taskController.get);

export default router;
