import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {activityRepository} from '../api/repositories/activity.repository';

jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findActiveInWorkspace: jest.fn(), findInWorkspace: jest.fn()}}));
jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {create: jest.fn(), listActiveByBoard: jest.fn(), findInWorkspace: jest.fn(), save: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn(), listActiveEmployees: jest.fn(), findActiveEmployee: jest.fn()}
}));
jest.mock('../api/repositories/submission.repository', () => ({submissionRepository: {listByTask: async () => []}}));
jest.mock('../api/repositories/activity.repository', () => ({
  activityRepository: {create: jest.fn(), listByTask: jest.fn()}
}));

const boards = jest.mocked(boardRepository);
const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const activity = jest.mocked(activityRepository);

type Method = 'get' | 'post' | 'patch';
const CSRF = 'csrf-test-token';
const ID = '507f1f77bcf86cd799439011';
const token = (userId: string, type: 'user' | 'admin' = 'user') => jwt.sign({userId, type}, env.JWT_SECRET);
const call = (method: Method, path: string, bearer?: string) => {
  const r = request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF);
  return bearer ? r.set('Authorization', `Bearer ${bearer}`) : r;
};
const asRole = (role: 'manager' | 'employee') =>
  users.findById.mockResolvedValue({id: 'u1', role, workspaceId: 'w1', status: 'active'} as any);

const ROUTES: [Method, string][] = [
  ['get', '/api/members'],
  ['post', '/api/tasks'],
  ['get', `/api/tasks?boardId=${ID}`],
  ['get', `/api/tasks/${ID}`],
  ['patch', `/api/tasks/${ID}`],
  ['post', `/api/tasks/${ID}/reassign`],
  ['post', `/api/tasks/${ID}/archive`]
];
const send = (m: Method, path: string, bearer?: string) => {
  const r = call(m, path, bearer);
  return m === 'get' ? r : r.send({});
};

beforeEach(() => jest.resetAllMocks());

describe.each(ROUTES)('%s %s permissions', (method, path) => {
  it('401 without a token', async () => {
    expect((await send(method, path)).status).toBe(401);
  });
  it('403 for an admin token', async () => {
    expect((await send(method, path, token('a1', 'admin'))).status).toBe(403);
  });
  it('403 for an employee', async () => {
    asRole('employee');
    expect((await send(method, path, token('u1'))).status).toBe(403);
  });
});

describe('manager', () => {
  beforeEach(() => asRole('manager'));
  const valid = {boardId: ID, title: 'T', assigneeId: ID, dueDate: '2026-12-31'};
  const post = (b: object) => call('post', '/api/tasks', token('u1')).send(b);

  it.each([
    ['impossible date', {dueDate: '2026-02-30'}],
    ['bad boardId', {boardId: 'abc'}],
    ['21 checklist items', {checklist: Array.from({length: 21}, () => ({text: 'x'}))}]
  ])('POST %s -> 400 VALIDATION_ERROR', async (_n, patch) => {
    const res = await post({...valid, ...patch});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('POST creates -> 201 {task}', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
    users.findActiveEmployee.mockResolvedValue({id: ID, firstName: 'A', lastName: 'B'} as any);
    tasks.create.mockImplementation(async (d: any) => ({id: 't1', lastActivityAt: new Date(), ...d}) as any);
    const res = await post(valid);
    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({id: 't1', dueDate: '2026-12-31', status: 'not_started'});
  });

  it('GET /api/tasks/abc -> 404 without hitting the repository', async () => {
    const res = await call('get', '/api/tasks/abc', token('u1'));
    expect(res.status).toBe(404);
    expect(tasks.findInWorkspace).not.toHaveBeenCalled();
  });

  it('GET /api/tasks without boardId -> 400', async () => {
    const res = await call('get', '/api/tasks', token('u1'));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/tasks with a foreign boardId -> 404', async () => {
    boards.findActiveInWorkspace.mockResolvedValue(null);
    const res = await call('get', `/api/tasks?boardId=${ID}`, token('u1'));
    expect(res.status).toBe(404);
    expect(boards.findActiveInWorkspace).toHaveBeenCalledWith(ID, 'w1');
  });

  it('GET /api/members -> 200 {members}', async () => {
    users.listActiveEmployees.mockResolvedValue([
      {id: 'e1', firstName: 'A', lastName: 'B', email: 'a@b.c', passwordHash: 'x'}
    ] as any);
    const res = await call('get', '/api/members', token('u1'));
    expect(res.body).toEqual({members: [{id: 'e1', firstName: 'A', lastName: 'B', email: 'a@b.c'}]});
    expect(users.listActiveEmployees).toHaveBeenCalledWith('w1');
  });

  it('GET /api/tasks/:id -> 200 with history', async () => {
    tasks.findInWorkspace.mockResolvedValue({
      id: ID,
      boardId: ID,
      assigneeId: 'e1',
      createdBy: 'u1',
      title: 't',
      description: '',
      priority: 'low',
      status: 'not_started',
      dueDate: null,
      checklist: [],
      attachmentRequired: false,
      lastActivityAt: new Date(),
      archivedAt: null
    } as any);
    boards.findInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
    users.findById.mockImplementation(async (id: string) =>
      id === 'u1'
        ? ({id, role: 'manager', workspaceId: 'w1', status: 'active', firstName: 'M', lastName: 'G'} as any)
        : ({id, firstName: 'E', lastName: 'X'} as any)
    );
    activity.listByTask.mockResolvedValue([{id: 'ev', type: 'created', at: new Date(), actorId: 'u1'}] as any);
    const res = await call('get', `/api/tasks/${ID}`, token('u1'));
    expect(res.status).toBe(200);
    expect(res.body.history[0]).toMatchObject({id: 'ev', type: 'created', actor: {id: 'u1', name: 'M G'}});
    expect(res.body.task.board).toEqual({id: ID, name: 'Web'});
    expect(res.body.task.assignee).toMatchObject({id: 'e1', name: 'E X'});
  });

  describe.each([
    ['patch', `/api/tasks/${ID}`, {title: 'x'}],
    ['post', `/api/tasks/${ID}/reassign`, {assigneeId: ID}],
    ['post', `/api/tasks/${ID}/archive`, {}]
  ] as [Method, string, object][])('%s %s', (method, path, body) => {
    it('404 for a task in another workspace, nothing saved', async () => {
      tasks.findInWorkspace.mockResolvedValue(null);
      users.findActiveEmployee.mockResolvedValue({id: ID, firstName: 'A', lastName: 'B'} as any);
      const res = await call(method, path, token('u1')).send(body);
      expect(res.status).toBe(404);
      expect(tasks.findInWorkspace).toHaveBeenCalledWith(ID, 'w1');
      expect(tasks.save).not.toHaveBeenCalled();
    });
  });

  it('reassign lowercases an uppercase assignee id before the lookup', async () => {
    tasks.findInWorkspace.mockResolvedValue({id: ID, assigneeId: 'e1', archivedAt: null} as any);
    users.findActiveEmployee.mockResolvedValue(null);
    await call('post', `/api/tasks/${ID}/reassign`, token('u1')).send({assigneeId: ID.toUpperCase()});
    expect(users.findActiveEmployee).toHaveBeenCalledWith(ID, 'w1');
  });

  it('PATCH {} -> 400 VALIDATION_ERROR', async () => {
    const res = await call('patch', `/api/tasks/${ID}`, token('u1')).send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH ignores workspaceId and assigneeId in the body', async () => {
    const t: any = {
      id: ID, boardId: ID, assigneeId: 'e1', workspaceId: 'w1', createdBy: 'u1', title: 't', description: '',
      priority: 'low', status: 'not_started', dueDate: null, checklist: [], attachmentRequired: false,
      lastActivityAt: new Date(), archivedAt: null
    };
    tasks.findInWorkspace.mockResolvedValue(t);
    boards.findInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
    const res = await call('patch', `/api/tasks/${ID}`, token('u1')).send({title: 'new', workspaceId: 'w9', assigneeId: ID});
    expect(res.status).toBe(200);
    expect(t.title).toBe('new');
    expect(t.workspaceId).toBe('w1');
    expect(t.assigneeId).toBe('e1');
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({meta: {fields: ['title']}}));
  });

  it('POST archive -> 204', async () => {
    tasks.findInWorkspace.mockResolvedValue({id: ID, archivedAt: null} as any);
    const res = await call('post', `/api/tasks/${ID}/archive`, token('u1')).send({});
    expect(res.status).toBe(204);
    expect(tasks.save).toHaveBeenCalled();
  });
});
