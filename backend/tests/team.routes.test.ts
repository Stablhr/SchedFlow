import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {authService} from '../api/services/auth.service';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {boardRepository} from '../api/repositories/board.repository';
import {activityRepository} from '../api/repositories/activity.repository';
import {submissionRepository} from '../api/repositories/submission.repository';
import {refreshSessionRepository} from '../api/repositories/refreshSession.repository';

jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {statsByAssignee: jest.fn(), listOpenByAssignees: jest.fn(), findInWorkspace: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn(), listEmployees: jest.fn(), setStatus: jest.fn()}
}));
jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findInWorkspace: jest.fn()}}));
jest.mock('../api/repositories/activity.repository', () => ({activityRepository: {listByTask: jest.fn()}}));
jest.mock('../api/repositories/submission.repository', () => ({submissionRepository: {listByTask: jest.fn()}}));
jest.mock('../api/repositories/refreshSession.repository', () => ({
  refreshSessionRepository: {revokeAllForUser: jest.fn(), findByJti: jest.fn(), create: jest.fn(), rotate: jest.fn(), revokeFamily: jest.fn()}
}));
jest.mock('../api/services/email.service', () => ({emailService: {sendEmail: jest.fn()}}));

const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const sessions = jest.mocked(refreshSessionRepository);

const CSRF = 'csrf-test-token';
const WS = '507f1f77bcf86cd7994390aa';
const BOSS = '507f1f77bcf86cd799439012';
const EMP = '507f1f77bcf86cd799439013';
const EMP2 = '507f1f77bcf86cd799439014';
const TASK = '507f1f77bcf86cd799439011';
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const call = (method: 'get' | 'post', path: string, as = BOSS) =>
  request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(as)}`);

const person = (over: object = {}) => ({id: EMP, role: 'employee', workspaceId: WS, status: 'active', firstName: 'Ann', lastName: 'Lee', email: 'ann@x.com', ...over}) as any;
const taskDoc = (over: object = {}) =>
  ({
    id: TASK, boardId: TASK, assigneeId: EMP, createdBy: BOSS, title: 't', description: '', priority: 'low', status: 'in_progress',
    dueDate: null, checklist: [], attachmentRequired: false, lastActivityAt: new Date(), archivedAt: null, ...over
  }) as any;

let others: Record<string, any>; // lookups other than the manager
beforeEach(() => {
  jest.resetAllMocks();
  others = {[EMP]: person()};
  users.findById.mockImplementation(async (id: string) => (id === BOSS ? person({id: BOSS, role: 'manager', firstName: 'Bo', lastName: 'Ss'}) : others[id] ?? null));
  users.setStatus.mockImplementation(async (id: string) => ({id: id.toLowerCase()}) as any);
  tasks.statsByAssignee.mockResolvedValue(new Map());
  tasks.listOpenByAssignees.mockResolvedValue([]);
  sessions.revokeAllForUser.mockResolvedValue({} as any);
});

describe('GET /api/members/team', () => {
  it('lists active and deactivated employees by name with current task and activity', async () => {
    users.listEmployees.mockResolvedValue([person({id: EMP2, firstName: 'Zed', lastName: 'Roe', status: 'deactivated'}), person()]);
    tasks.statsByAssignee.mockResolvedValue(new Map([[EMP, {active: 2, last: new Date('2026-12-10T10:00:00Z')}]]));
    tasks.listOpenByAssignees.mockResolvedValue([
      taskDoc({title: 'newest', status: 'blocked', checklist: [{done: true}, {done: false}]}),
      taskDoc({id: 'old', title: 'older'})
    ]);
    const res = await call('get', '/api/members/team');
    expect(res.status).toBe(200);
    expect(tasks.listOpenByAssignees).toHaveBeenCalledWith(WS, [EMP2, EMP]);
    expect(res.body.members).toEqual([
      {id: EMP, name: 'Ann Lee', email: 'ann@x.com', status: 'active', activeTaskCount: 2, currentTask: {id: TASK, title: 'newest', status: 'blocked', progress: {done: 1, total: 2}}, lastActivityAt: '2026-12-10T10:00:00.000Z'},
      {id: EMP2, name: 'Zed Roe', email: 'ann@x.com', status: 'deactivated', activeTaskCount: 0, currentTask: null, lastActivityAt: null}
    ]);
  });

  it('403 for an employee', async () => {
    expect((await call('get', '/api/members/team', EMP)).status).toBe(403);
  });
});

describe('deactivate / reactivate', () => {
  it('deactivate sets the status, revokes sessions and is idempotent', async () => {
    for (let i = 0; i < 2; i++) {
      const res = await call('post', `/api/members/${EMP}/deactivate`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({member: {id: EMP, status: 'deactivated'}});
    }
    expect(users.setStatus).toHaveBeenCalledWith(EMP, WS, 'deactivated');
    expect(sessions.revokeAllForUser).toHaveBeenCalledWith(EMP);
  });

  it('reactivate sets active', async () => {
    const res = await call('post', `/api/members/${EMP}/reactivate`);
    expect(res.body).toEqual({member: {id: EMP, status: 'active'}});
    expect(users.setStatus).toHaveBeenCalledWith(EMP, WS, 'active');
  });

  it.each(['deactivate', 'reactivate'])('%s: self, other workspace or malformed id -> 404, nothing changed', async (action) => {
    users.setStatus.mockResolvedValue(null); // the filter matches no employee of my workspace (guard tested in user.repository.test.ts)
    expect((await call('post', `/api/members/${BOSS}/${action}`)).status).toBe(404);
    expect((await call('post', `/api/members/${EMP2}/${action}`)).status).toBe(404);
    expect((await call('post', `/api/members/abc/${action}`)).status).toBe(404);
    expect(users.setStatus).toHaveBeenCalledTimes(2); // malformed id never reaches the repository
    expect(sessions.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('revokes sessions by the canonical id even for an uppercase route id', async () => {
    const res = await call('post', `/api/members/${EMP.toUpperCase()}/deactivate`);
    expect(res.body.member.id).toBe(EMP);
    expect(sessions.revokeAllForUser).toHaveBeenCalledWith(EMP);
  });

  it('403 for an employee', async () => {
    expect((await call('post', `/api/members/${EMP}/deactivate`, EMP)).status).toBe(403);
  });
});

describe('deactivated sessions', () => {
  it('me -> 401 ACCOUNT_DEACTIVATED', async () => {
    users.findById.mockResolvedValue(person({status: 'deactivated'}));
    await expect(authService.getMe(EMP)).rejects.toMatchObject({statusCode: 401, code: 'ACCOUNT_DEACTIVATED'});
  });

  it('changePassword -> 403 ACCOUNT_DEACTIVATED', async () => {
    users.findById.mockResolvedValue(person({status: 'deactivated', passwordHash: 'x'}));
    await expect(authService.changePassword(EMP, 'a', 'b')).rejects.toMatchObject({statusCode: 403, code: 'ACCOUNT_DEACTIVATED'});
  });

  it('refresh -> 401 ACCOUNT_DEACTIVATED', async () => {
    users.findById.mockResolvedValue(person({status: 'deactivated', isVerified: true}));
    const refresh = jwt.sign({userId: EMP, type: 'user', jti: 'j1'}, env.JWT_REFRESH_SECRET);
    await expect(authService.refreshAccessToken(refresh)).rejects.toMatchObject({statusCode: 401, code: 'ACCOUNT_DEACTIVATED'});
    expect(sessions.rotate).not.toHaveBeenCalled();
  });
});

describe('assignee.needsReassigning on GET /api/tasks/:id', () => {
  const flag = async (task: object) => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc(task));
    (boardRepository.findInWorkspace as jest.Mock).mockResolvedValue({id: TASK, name: 'Web'});
    (activityRepository.listByTask as jest.Mock).mockResolvedValue([]);
    (submissionRepository.listByTask as jest.Mock).mockResolvedValue([]);
    const res = await call('get', `/api/tasks/${TASK}`);
    expect(res.status).toBe(200);
    return res.body.task.assignee.needsReassigning;
  };

  it('false for an active employee of the workspace', async () => expect(await flag({})).toBe(false));
  it('true when deactivated, false again once reactivated', async () => {
    others[EMP] = person({status: 'deactivated'});
    expect(await flag({})).toBe(true);
    others[EMP] = person();
    expect(await flag({})).toBe(false);
  });
  it('true when the assignee left the workspace', async () => {
    others[EMP] = person({workspaceId: null});
    expect(await flag({})).toBe(true);
  });
  it('true when the assignee is missing', async () => {
    delete others[EMP];
    expect(await flag({})).toBe(true);
  });
  it('false on an archived task of a deactivated person', async () => {
    others[EMP] = person({status: 'deactivated'});
    expect(await flag({archivedAt: new Date()})).toBe(false);
  });
  it('reassigning to an active employee clears the flag', async () => {
    others[EMP] = person({status: 'deactivated'});
    expect(await flag({})).toBe(true);
    others[EMP2] = person({id: EMP2});
    expect(await flag({assigneeId: EMP2})).toBe(false);
  });
  it('false on a verified task of a deactivated person', async () => {
    others[EMP] = person({status: 'deactivated'});
    expect(await flag({status: 'verified'})).toBe(false);
  });
});
