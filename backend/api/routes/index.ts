import Router from 'express';
import authRoutes from './auth.routes';
import inviteRoutes from './invite.routes';
import boardRoutes from './board.routes';
import taskRoutes from './task.routes';
import memberRoutes from './member.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/invites', inviteRoutes);
router.use('/boards', boardRoutes);
router.use('/tasks', taskRoutes);
router.use('/members', memberRoutes);

export default router;