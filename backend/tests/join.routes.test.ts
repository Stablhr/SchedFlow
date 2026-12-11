import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {userRepository} from '../api/repositories/user.repository';
import {inviteRepository} from '../api/repositories/invite.repository';
import {workspaceRepository} from '../api/repositories/workspace.repository';
import {joinService} from '../api/services/join.service';

jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {
    findById: jest.fn(),
    setJoinRequest: jest.fn(),
    clearJoinRequest: jest.fn(),
    leaveWorkspace: jest.fn(),
    listPendingJoinRequests: jest.fn(),
    resolveJoinRequest: jest.fn()
  }
}));
jest.mock('../api/repositories/invite.repository', () => ({inviteRepository: {revokePendingByEmail: jest.fn()}}));
jest.mock('../api/repositories/workspace.repository', () => ({
  workspaceRepository: {findById: jest.fn(), findByJoinCode: jest.fn(), setJoinCode: jest.fn(), setJoinCodeIfMissing: jest.fn()}
}));

const users = jest.mocked(userRepository);
const invites = jest.mocked(inviteRepository);
const workspaces = jest.mocked(workspaceRepository);

type Method = 'get' | 'post' | 'delete';
const CSRF = 'csrf-test-token';
const ID = '507f1f77bcf86cd799439011';
const WS = '507f1f77bcf86cd799439012';
const token = (userId: string, type: 'user' | 'admin' = 'user') => jwt.sign({userId, type}, env.JWT_SECRET);
const call = (method: Method, path: string, bearer?: string) => {
  const r = request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF);
  return bearer ? r.set('Authorization', `Bearer ${bearer}`) : r;
};
const asUser = (u: object) => users.findById.mockResolvedValue({id: 'u1', status: 'active', ...u} as any);
const loose = () => {
  asUser({role: 'employee', workspaceId: null});
  users.setJoinRequest.mockResolvedValue({} as any);
};

beforeEach(() => jest.resetAllMocks());

describe('codes', () => {
  it('normalises input', () => expect(joinService.normaliseCode(' k7p-4qx ')).toBe('K7P4QX'));
  it('generates only unambiguous characters', () => {
    for (let i = 0; i < 200; i++) expect(joinService.generateCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });
});

describe('employee side', () => {
  it('401 without a token, 403 for an admin', async () => {
    expect((await call('get', '/api/join')).status).toBe(401);
    expect((await call('get', '/api/join', token('a1', 'admin'))).status).toBe(403);
  });

  it('POST with a valid code stores the request', async () => {
    loose();
    workspaces.findByJoinCode.mockResolvedValue({id: WS, name: 'Dynamic VA'} as any);
    const res = await call('post', '/api/join', token('u1')).send({code: ' k7p-4qx '});
    expect(res.status).toBe(200);
    expect(workspaces.findByJoinCode).toHaveBeenCalledWith('K7P4QX');
    expect(users.setJoinRequest).toHaveBeenCalledWith('u1', WS, expect.any(Date));
    expect(res.body.request).toMatchObject({workspaceName: 'Dynamic VA', declined: false});
  });

  it.each([['unknown code', 'K7P4QX', null], ['malformed code', 'abc', null]])(
    '%s -> 404 JOIN_CODE_INVALID',
    async (_n, code) => {
      loose();
      workspaces.findByJoinCode.mockResolvedValue(null);
      const res = await call('post', '/api/join', token('u1')).send({code});
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('JOIN_CODE_INVALID');
      expect(users.setJoinRequest).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['manager', {role: 'manager', workspaceId: WS}],
    ['employee already in a workspace', {role: 'employee', workspaceId: WS}]
  ])('%s -> 409 LEAVE_WORKSPACE_FIRST', async (_n, u) => {
    asUser(u);
    const res = await call('post', '/api/join', token('u1')).send({code: 'K7P4QX'});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LEAVE_WORKSPACE_FIRST');
  });

  it('request that loses a race with an approve -> 409', async () => {
    loose();
    workspaces.findByJoinCode.mockResolvedValue({id: WS, name: 'A'} as any);
    users.setJoinRequest.mockResolvedValue(null);
    const res = await call('post', '/api/join', token('u1')).send({code: 'K7P4QX'});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LEAVE_WORKSPACE_FIRST');
  });

  it('deactivated user -> 403 on join and leave', async () => {
    asUser({role: 'employee', workspaceId: null, status: 'deactivated'});
    for (const [path, body] of [['/api/join', {code: 'K7P4QX'}], ['/api/join/leave', {}]] as const) {
      const res = await call('post', path, token('u1')).send(body);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ACCOUNT_DEACTIVATED');
    }
    expect(users.setJoinRequest).not.toHaveBeenCalled();
    expect(users.leaveWorkspace).not.toHaveBeenCalled();
  });

  it('a second code replaces the first request', async () => {
    loose();
    workspaces.findByJoinCode.mockResolvedValueOnce({id: WS, name: 'A'} as any).mockResolvedValueOnce({id: ID, name: 'B'} as any);
    await call('post', '/api/join', token('u1')).send({code: 'AAAAAA'});
    await call('post', '/api/join', token('u1')).send({code: 'BBBBBB'});
    expect(users.setJoinRequest).toHaveBeenLastCalledWith('u1', ID, expect.any(Date));
  });

  it('DELETE clears the request', async () => {
    const res = await call('delete', '/api/join', token('u1'));
    expect(res.status).toBe(204);
    expect(users.clearJoinRequest).toHaveBeenCalledWith('u1');
  });

  it('GET reports a declined request', async () => {
    const requestedAt = new Date('2026-12-01');
    asUser({role: 'employee', workspaceId: null, joinRequest: {workspaceId: WS, requestedAt, declinedAt: new Date()}});
    workspaces.findById.mockResolvedValue({name: 'Dynamic VA'} as any);
    const res = await call('get', '/api/join', token('u1'));
    expect(res.body).toEqual({
      request: {workspaceName: 'Dynamic VA', requestedAt: requestedAt.toISOString(), declined: true},
      inWorkspace: false
    });
  });

  it('GET with no request, and for members', async () => {
    loose();
    expect((await call('get', '/api/join', token('u1'))).body).toEqual({request: null, inWorkspace: false});
    asUser({role: 'employee', workspaceId: WS});
    expect((await call('get', '/api/join', token('u1'))).body).toEqual({request: null, inWorkspace: true});
    asUser({role: 'manager', workspaceId: WS});
    expect((await call('get', '/api/join', token('u1'))).body.inWorkspace).toBe(true);
  });

  it('an employee without a workspace is still blocked from /api/my/tasks', async () => {
    loose();
    const res = await call('get', '/api/my/tasks', token('u1'));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NO_WORKSPACE');
  });

  it('leave: employee 204, manager 403', async () => {
    asUser({role: 'employee', workspaceId: WS});
    expect((await call('post', '/api/join/leave', token('u1'))).status).toBe(204);
    expect(users.leaveWorkspace).toHaveBeenCalledWith('u1');
    asUser({role: 'manager', workspaceId: WS});
    expect((await call('post', '/api/join/leave', token('u1'))).status).toBe(403);
  });
});

describe('leader side', () => {
  const asManager = () => asUser({role: 'manager', workspaceId: WS});

  it.each([
    ['get', '/api/workspace/join-code'],
    ['post', '/api/workspace/join-code/reset'],
    ['get', '/api/workspace/join-requests'],
    ['post', `/api/workspace/join-requests/${ID}/approve`],
    ['post', `/api/workspace/join-requests/${ID}/decline`]
  ] as [Method, string][])('%s %s -> 403 for an employee', async (m, path) => {
    asUser({role: 'employee', workspaceId: WS});
    expect((await call(m, path, token('u1'))).status).toBe(403);
  });

  it('GET join-code returns the existing code', async () => {
    asManager();
    workspaces.findById.mockResolvedValue({joinCode: 'K7P4QX'} as any);
    const res = await call('get', '/api/workspace/join-code', token('u1'));
    expect(res.body).toEqual({code: 'K7P4QX'});
    expect(workspaces.setJoinCode).not.toHaveBeenCalled();
  });

  it('GET join-code lazily generates and saves one', async () => {
    asManager();
    workspaces.findById.mockResolvedValue({} as any);
    workspaces.setJoinCodeIfMissing.mockResolvedValue({matchedCount: 1} as any);
    const res = await call('get', '/api/workspace/join-code', token('u1'));
    expect(res.body.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(workspaces.setJoinCodeIfMissing).toHaveBeenCalledWith(WS, res.body.code);
  });

  it('lazy code lost a race: returns the stored code', async () => {
    asManager();
    workspaces.findById.mockResolvedValueOnce({} as any).mockResolvedValueOnce({joinCode: 'WINNER'} as any);
    workspaces.setJoinCodeIfMissing.mockResolvedValue({matchedCount: 0} as any);
    const res = await call('get', '/api/workspace/join-code', token('u1'));
    expect(res.body).toEqual({code: 'WINNER'});
  });

  it('reset saves a new code; the old one then 404s on join', async () => {
    asManager();
    const res = await call('post', '/api/workspace/join-code/reset', token('u1'));
    expect(res.status).toBe(200);
    expect(workspaces.setJoinCode).toHaveBeenCalledWith(WS, res.body.code);

    const fresh = res.body.code;
    loose();
    workspaces.findByJoinCode.mockImplementation(async (c) => (c === fresh ? ({id: WS, name: 'W'} as any) : null));
    const old = await call('post', '/api/join', token('u2')).send({code: 'k7p-4qx'});
    expect(workspaces.findByJoinCode).toHaveBeenCalledWith('K7P4QX');
    expect(old.status).toBe(404);
    expect((await call('post', '/api/join', token('u2')).send({code: fresh})).status).toBe(200);
  });

  it('retries on a duplicate-key collision', async () => {
    asManager();
    workspaces.setJoinCode.mockRejectedValueOnce({code: 11000}).mockResolvedValue({} as any);
    expect((await call('post', '/api/workspace/join-code/reset', token('u1'))).status).toBe(200);
    expect(workspaces.setJoinCode).toHaveBeenCalledTimes(2);
  });

  it('lists pending requests for my workspace', async () => {
    asManager();
    const requestedAt = new Date('2026-12-02');
    users.listPendingJoinRequests.mockResolvedValue([
      {id: ID, firstName: 'Ann', lastName: 'Lee', email: 'a@x.com', joinRequest: {requestedAt}}
    ] as any);
    const res = await call('get', '/api/workspace/join-requests', token('u1'));
    expect(users.listPendingJoinRequests).toHaveBeenCalledWith(WS);
    expect(res.body.requests).toEqual([
      {userId: ID, firstName: 'Ann', lastName: 'Lee', email: 'a@x.com', requestedAt: requestedAt.toISOString()}
    ]);
  });

  it('approve / decline run the atomic update scoped to my workspace', async () => {
    asManager();
    users.resolveJoinRequest.mockResolvedValue({email: 'Ann@X.com'} as any);
    expect((await call('post', `/api/workspace/join-requests/${ID}/approve`, token('u1'))).status).toBe(204);
    expect(invites.revokePendingByEmail).toHaveBeenCalledTimes(1);
    expect(invites.revokePendingByEmail).toHaveBeenCalledWith('Ann@X.com');
    expect(users.resolveJoinRequest).toHaveBeenLastCalledWith(ID, WS, 'approve');
    expect((await call('post', `/api/workspace/join-requests/${ID}/decline`, token('u1'))).status).toBe(204);
    expect(users.resolveJoinRequest).toHaveBeenLastCalledWith(ID, WS, 'decline');
    expect(invites.revokePendingByEmail).toHaveBeenCalledTimes(1); // only approve
  });

  it('404 when the atomic update matches nothing, or the id is malformed', async () => {
    asManager();
    users.resolveJoinRequest.mockResolvedValue(null);
    const res = await call('post', `/api/workspace/join-requests/${ID}/approve`, token('u1'));
    expect(res.status).toBe(404);
    expect(invites.revokePendingByEmail).not.toHaveBeenCalled();
    expect(res.body.code).toBe('NOT_FOUND');
    users.resolveJoinRequest.mockClear();
    expect((await call('post', '/api/workspace/join-requests/nope/decline', token('u1'))).status).toBe(404);
    expect(users.resolveJoinRequest).not.toHaveBeenCalled();
  });
});
