import Router from 'express';
import authRoutes from './auth.routes';
import inviteRoutes from './invite.routes';
import boardRoutes from './board.routes';
import taskRoutes from './task.routes';
import memberRoutes from './member.routes';
import myRoutes from './my.routes';
import submissionRoutes from './submission.routes';
import reviewRoutes from './review.routes';
import joinRoutes from './join.routes';
import workspaceRoutes from './workspace.routes';
import overviewRoutes from './overview.routes';
import reportRoutes from './report.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/invites', inviteRoutes);
router.use('/boards', boardRoutes);
router.use('/tasks', taskRoutes);
router.use('/members', memberRoutes);
router.use('/my', myRoutes);
router.use('/submissions', submissionRoutes);
router.use('/reviews', reviewRoutes);
router.use('/join', joinRoutes);
router.use('/workspace', workspaceRoutes);
router.use('/overview', overviewRoutes);
router.use('/reports', reportRoutes);

export default router;