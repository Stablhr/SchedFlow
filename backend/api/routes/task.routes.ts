import {Router} from 'express';
import {taskController} from '../controllers/task.controller';
import {validate} from '../middleware/validation';
import {createTaskDto, listTasksQueryDto, updateTaskDto, reassignTaskDto, reviewDto} from '../dtos/task.dto';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.post('/', validate(createTaskDto), taskController.create);
router.get('/', validate(listTasksQueryDto, 'query'), taskController.list);
router.get('/:id', taskController.get);
router.patch('/:id', validate(updateTaskDto), taskController.update);
router.post('/:id/reassign', validate(reassignTaskDto), taskController.reassign);
router.post('/:id/review', validate(reviewDto), taskController.review);
router.post('/:id/archive', taskController.archive);

export default router;
