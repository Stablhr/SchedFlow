import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {activityRepository} from '../api/repositories/activity.repository';

jest.mock('../api/repositories/board.repository', () => ({
  boardRepository: {findActiveInWorkspace: jest.fn(), findInWorkspace: jest.fn(), listActive: jest.fn()}
}));
jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {create: jest.fn(), listActiveByAssignee: jest.fn(), findInWorkspace: jest.fn(), save: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn(), findActiveEmployee: jest.fn()}
}));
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
const ME = '507f1f77bcf86cd799439012';
const OTHER = '507f1f77bcf86cd799439013';
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const call = (method: Method, path: string) =>
  request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(ME)}`);

const me = (role: 'manager' | 'employee') =>
  users.findById.mockImplementation(
    async (id: string) => ({id, role, workspaceId: 'w1', status: 'active', firstName: 'Em', lastName: 'Ploy'}) as any
  );
const taskDoc = (over: object = {}) =>
  ({
    id: ID,
    boardId: ID,
    assigneeId: ME,
    createdBy: OTHER,
    title: 't',
    description: '',
    priority: 'low',
    status: 'not_started',
    dueDate: null,
    checklist: [],
    attachmentRequired: false,
    lastActivityAt: new Date(),
    archivedAt: null,
    ...over
  }) as any;

beforeEach(() => {
  jest.resetAllMocks();
  me('employee');
});

describe('role guards', () => {
  it('manager gets 403 on GET /api/my/tasks', async () => {
    me('manager');
    expect((await call('get', '/api/my/tasks')).status).toBe(403);
  });
  it('employee gets 403 on GET /api/tasks/:id', async () => {
    expect((await call('get', `/api/tasks/${ID}`)).status).toBe(403);
  });
});

describe('GET /api/my/tasks', () => {
  it('returns only my tasks, due date ascending with nulls last', async () => {
    tasks.listActiveByAssignee.mockResolvedValue([
      taskDoc({id: 'a', title: 'none', dueDate: null}),
      taskDoc({id: 'b', title: 'late', dueDate: new Date('2026-12-20T00:00:00Z')}),
      taskDoc({id: 'c', title: 'soon', dueDate: new Date('2026-12-11T00:00:00Z')})
    ]);
    const res = await call('get', '/api/my/tasks');
    expect(res.status).toBe(200);
    expect(res.body.tasks.map((t: any) => t.title)).toEqual(['soon', 'late', 'none']);
    expect(tasks.listActiveByAssignee).toHaveBeenCalledWith('w1', ME);
  });
});

describe('GET /api/my/tasks/:id', () => {
  it('404 for a task assigned to someone else', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({assigneeId: OTHER}));
    expect((await call('get', `/api/my/tasks/${ID}`)).status).toBe(404);
  });
  it('404 for an archived task', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({archivedAt: new Date()}));
    expect((await call('get', `/api/my/tasks/${ID}`)).status).toBe(404);
  });
  it('404 for a malformed id', async () => {
    const res = await call('get', '/api/my/tasks/abc');
    expect(res.status).toBe(404);
    expect(tasks.findInWorkspace).not.toHaveBeenCalled();
  });
  it('200 with task, history and empty submissions for my task', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    boards.findInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
    activity.listByTask.mockResolvedValue([]);
    const res = await call('get', `/api/my/tasks/${ID}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({task: {id: ID, board: {name: 'Web'}}, history: [], submissions: []});
  });
});

describe('POST /api/my/tasks', () => {
  const valid = {boardId: ID, title: 'Mine', dueDate: '2026-12-31'};
  const post = (b: object) => call('post', '/api/my/tasks').send(b);

  it('sets assigneeId and createdBy to me', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
    users.findActiveEmployee.mockResolvedValue({id: ME, firstName: 'Em', lastName: 'Ploy'} as any);
    tasks.create.mockImplementation(async (d: any) => ({id: 't1', lastActivityAt: new Date(), ...d}) as any);
    const res = await post(valid);
    expect(res.status).toBe(201);
    expect(res.body.task.selfAdded).toBe(true);
    expect(res.body.task.assignee.id).toBe(ME);
    expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({assigneeId: ME, createdBy: ME}));
  });
  it.each([OTHER, ME])('assigneeId %s in body -> 400 VALIDATION_ERROR', async (assigneeId) => {
    const res = await post({...valid, assigneeId});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(tasks.create).not.toHaveBeenCalled();
  });
  it('archived or foreign board -> 404', async () => {
    boards.findActiveInWorkspace.mockResolvedValue(null);
    expect((await post(valid)).status).toBe(404);
  });
});

describe('GET /api/my/boards', () => {
  it('returns id and name only', async () => {
    boards.listActive.mockResolvedValue([{id: ID, name: 'Web', description: 'secret'}] as any);
    const res = await call('get', '/api/my/boards');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({boards: [{id: ID, name: 'Web'}]});
    expect(boards.listActive).toHaveBeenCalledWith('w1');
  });
});
