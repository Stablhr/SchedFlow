import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';

jest.mock('../api/repositories/board.repository', () => ({
  boardRepository: {
    listActive: jest.fn(),
    create: jest.fn(),
    findActiveInWorkspace: jest.fn(),
    update: jest.fn(),
    archive: jest.fn()
  }
}));
jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {countActiveByBoards: jest.fn(), archiveAllInBoard: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn()}
}));

const boards = jest.mocked(boardRepository);
const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);

type Method = 'get' | 'post' | 'patch';
const CSRF = 'csrf-test-token';
const ID = '507f1f77bcf86cd799439011';
const token = (userId: string, type: 'user' | 'admin' = 'user') =>
  jwt.sign({userId, type}, env.JWT_SECRET);
// Mutating requests need a matching CSRF cookie + header (the real csrfProtection runs).
const call = (method: Method, path: string, bearer?: string) => {
  const r = request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF);
  return bearer ? r.set('Authorization', `Bearer ${bearer}`) : r;
};
const asRole = (role: 'manager' | 'employee') =>
  users.findById.mockResolvedValue({id: 'u1', role, workspaceId: 'w1', status: 'active'} as any);

const ROUTES: [Method, string][] = [
  ['get', '/api/boards'],
  ['post', '/api/boards'],
  ['patch', `/api/boards/${ID}`],
  ['post', `/api/boards/${ID}/archive`]
];
const send = (m: Method, path: string, bearer?: string) => {
  const r = call(m, path, bearer);
  return m === 'get' ? r : r.send({name: 'Website'});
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
  beforeEach(() => {
    asRole('manager');
    boards.create.mockImplementation(async (d: any) => ({id: 'b1', ...d}) as any);
  });
  const post = (b: object) => call('post', '/api/boards', token('u1')).send(b);

  it('POST trims the name and scopes to the member workspace', async () => {
    const res = await post({name: '  Website  '});
    expect(res.status).toBe(201);
    expect(res.body.board.name).toBe('Website');
    expect(boards.create).toHaveBeenCalledWith(expect.objectContaining({workspaceId: 'w1', name: 'Website'}));
  });

  it('POST ignores a workspaceId in the body', async () => {
    await post({name: 'A', workspaceId: 'other'});
    expect(boards.create).toHaveBeenCalledWith(expect.objectContaining({workspaceId: 'w1'}));
    expect(boards.create.mock.calls[0][0]).not.toHaveProperty('workspaceId', 'other');
  });

  it.each([[''], ['x'.repeat(61)]])('POST invalid name %j -> 400 VALIDATION_ERROR', async (name) => {
    const res = await post({name});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(boards.create).not.toHaveBeenCalled();
  });

  it('GET -> 200 with taskCount', async () => {
    boards.listActive.mockResolvedValue([{id: 'b1', name: 'Web', description: 'd'}] as any);
    tasks.countActiveByBoards.mockResolvedValue(new Map([['b1', 3]]));
    const res = await call('get', '/api/boards', token('u1'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({boards: [{id: 'b1', name: 'Web', description: 'd', taskCount: 3}]});
    expect(boards.listActive).toHaveBeenCalledWith('w1');
  });

  it('PATCH renames and returns the board', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: ID, name: 'Old', description: ''} as any);
    boards.update.mockResolvedValue({id: ID, name: 'New', description: ''} as any);
    const res = await call('patch', `/api/boards/${ID}`, token('u1')).send({name: 'New'});
    expect(res.status).toBe(200);
    expect(res.body.board).toEqual({id: ID, name: 'New', description: ''});
  });

  it('PATCH with no fields -> 400', async () => {
    const res = await call('patch', `/api/boards/${ID}`, token('u1')).send({});
    expect(res.status).toBe(400);
  });

  it.each([
    ['patch', `/api/boards/${ID}`],
    ['post', `/api/boards/${ID}/archive`]
  ] as [Method, string][])('%s a board that is missing or foreign -> 404', async (m, path) => {
    boards.findActiveInWorkspace.mockResolvedValue(null);
    const res = await call(m, path, token('u1')).send({name: 'X'});
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(boards.findActiveInWorkspace).toHaveBeenCalledWith(ID, 'w1');
    expect(boards.update).not.toHaveBeenCalled();
    expect(boards.archive).not.toHaveBeenCalled();
  });

  it.each([
    ['patch', '/api/boards/abc'],
    ['post', '/api/boards/abc/archive']
  ] as [Method, string][])('%s a malformed id -> 404 without hitting the repository', async (m, path) => {
    const res = await call(m, path, token('u1')).send({name: 'X'});
    expect(res.status).toBe(404);
    expect(boards.findActiveInWorkspace).not.toHaveBeenCalled();
  });

  it('archive -> 204 and archives the board tasks', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: ID} as any);
    const res = await call('post', `/api/boards/${ID}/archive`, token('u1'));
    expect(res.status).toBe(204);
    expect(boards.archive).toHaveBeenCalledWith(ID);
    expect(tasks.archiveAllInBoard).toHaveBeenCalledWith(ID);
  });
});
