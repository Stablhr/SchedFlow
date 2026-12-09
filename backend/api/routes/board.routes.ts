import {Router} from 'express';
import {boardController} from '../controllers/board.controller';
import {validate} from '../middleware/validation';
import {createBoardDto, updateBoardDto} from '../dtos/board.dto';
import {workspaceLimiter} from '../middleware/rateLimit';
import {requireAuth} from '../middleware/auth';
import {loadMember, requireRole} from '../middleware/member';

const router = Router();
router.use(workspaceLimiter, requireAuth, loadMember, requireRole('manager'));

router.get('/', boardController.list);
router.post('/', validate(createBoardDto), boardController.create);
router.patch('/:id', validate(updateBoardDto), boardController.update);
router.post('/:id/archive', boardController.archive);

export default router;
