import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {inviteRepository} from '../api/repositories/invite.repository';
import {userRepository} from '../api/repositories/user.repository';
import {workspaceRepository} from '../api/repositories/workspace.repository';

jest.mock('../api/repositories/invite.repository', () => ({
  inviteRepository: {
    create: jest.fn(),
    findPendingByEmail: jest.fn(),
    findByIdInWorkspace: jest.fn(),
    listPending: jest.fn(),
    revoke: jest.fn(),
    deleteById: jest.fn()
  }
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn(), findByEmail: jest.fn()}
}));
jest.mock('../api/repositories/workspace.repository', () => ({
  workspaceRepository: {findById: jest.fn()}
}));
jest.mock('../api/services/email.service', () => ({
  emailService: {sendEmail: jest.fn()}
}));

const invites = jest.mocked(inviteRepository);
const users = jest.mocked(userRepository);
const workspaces = jest.mocked(workspaceRepository);

const CSRF = 'csrf-test-token';
const token = (userId: string, type: 'user' | 'admin' = 'user') =>
  jwt.sign({userId, type}, env.JWT_SECRET);
// Mutating requests need a matching CSRF cookie + header (the real csrfProtection runs).
const call = (method: 'get' | 'post' | 'delete', path: string, bearer?: string) => {
  const r = request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF);
  return bearer ? r.set('Authorization', `Bearer ${bearer}`) : r;
};
const asRole = (role: 'manager' | 'employee') =>
  users.findById.mockResolvedValue({id: 'u1', role, workspaceId: 'w1', status: 'active'} as any);

const body = {email: 'ana@x.com', firstName: 'Ana', lastName: 'Reyes'};
const ROUTES: ['get' | 'post' | 'delete', string][] = [
  ['get', '/api/invites'],
  ['post', '/api/invites'],
  ['delete', '/api/invites/507f1f77bcf86cd799439011']
];
const send = (m: 'get' | 'post' | 'delete', path: string, bearer?: string) =>
  m === 'post' ? call(m, path, bearer).send(body) : call(m, path, bearer);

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

  it('POST /api/invites -> 201 {invite}', async () => {
    users.findByEmail.mockResolvedValue(null);
    invites.findPendingByEmail.mockResolvedValue(null);
    workspaces.findById.mockResolvedValue({name: 'Acme'} as any);
    invites.create.mockImplementation(async (d: any) => ({id: 'i1', ...d}) as any);
    const res = await send('post', '/api/invites', token('u1'));
    expect(res.status).toBe(201);
    expect(res.body.invite).toMatchObject({id: 'i1', email: 'ana@x.com', firstName: 'Ana'});
  });

  it('GET /api/invites -> 200 {invites}', async () => {
    invites.listPending.mockResolvedValue([
      {id: 'i1', email: 'ana@x.com', firstName: 'Ana', lastName: 'Reyes', expiresAt: new Date()}
    ] as any);
    const res = await send('get', '/api/invites', token('u1'));
    expect(res.status).toBe(200);
    expect(res.body.invites).toHaveLength(1);
  });

  it("DELETE another workspace's invite -> 404", async () => {
    invites.findByIdInWorkspace.mockResolvedValue(null);
    const res = await send('delete', '/api/invites/507f1f77bcf86cd799439011', token('u1'));
    expect(res.status).toBe(404);
    expect(invites.revoke).not.toHaveBeenCalled();
  });

  it('DELETE a malformed id -> 404', async () => {
    expect((await send('delete', '/api/invites/not-an-id', token('u1'))).status).toBe(404);
  });
});

it('POST /api/invites/lookup with a malformed token -> 400 VALIDATION_ERROR', async () => {
  const res = await call('post', '/api/invites/lookup').send({token: 'nope'});
  expect(res.status).toBe(400);
  expect(res.body.code).toBe('VALIDATION_ERROR');
});
