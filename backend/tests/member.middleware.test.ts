import bcrypt from 'bcrypt';
import {loadMember, requireRole} from '../api/middleware/member';
import {authService} from '../api/services/auth.service';
import {userRepository} from '../api/repositories/user.repository';
import {workspaceRepository} from '../api/repositories/workspace.repository';
import {adminRepository} from '../api/repositories/admin.repository';

jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findById: jest.fn(), findByEmail: jest.fn()}
}));
jest.mock('../api/repositories/workspace.repository', () => ({
  workspaceRepository: {findById: jest.fn()}
}));
jest.mock('../api/repositories/admin.repository', () => ({
  adminRepository: {findByEmailOrUsername: jest.fn()}
}));
jest.mock('../api/services/email.service', () => ({
  emailService: {sendEmail: jest.fn()}
}));

const users = jest.mocked(userRepository);
const workspaces = jest.mocked(workspaceRepository);
const admins = jest.mocked(adminRepository);

const run = async (req: any) => {
  const next = jest.fn();
  await loadMember(req, {} as any, next);
  return next;
};
const userReq = () => ({auth: {userId: 'u1', type: 'user'}}) as any;
const dbUser = (over = {}) =>
  ({id: 'u1', role: 'employee', workspaceId: {toString: () => 'w1'}, status: 'active', ...over}) as any;

beforeEach(() => jest.resetAllMocks());

it('sets req.member for an active user', async () => {
  users.findById.mockResolvedValue(dbUser());
  const req = userReq();
  const next = await run(req);
  expect(next).toHaveBeenCalledWith();
  expect(req.member).toEqual({userId: 'u1', role: 'employee', workspaceId: 'w1'});
});

it('rejects admin tokens with 403 FORBIDDEN', async () => {
  const next = await run({auth: {userId: 'a1', type: 'admin'}});
  expect(next).toHaveBeenCalledWith(expect.objectContaining({statusCode: 403, code: 'FORBIDDEN'}));
});

it('rejects a deactivated user with 403 ACCOUNT_DEACTIVATED', async () => {
  users.findById.mockResolvedValue(dbUser({status: 'deactivated'}));
  const next = await run(userReq());
  expect(next).toHaveBeenCalledWith(expect.objectContaining({statusCode: 403, code: 'ACCOUNT_DEACTIVATED'}));
});

it('rejects a user without a workspace with 403 NO_WORKSPACE', async () => {
  users.findById.mockResolvedValue(dbUser({workspaceId: null}));
  const next = await run(userReq());
  expect(next).toHaveBeenCalledWith(expect.objectContaining({statusCode: 403, code: 'NO_WORKSPACE'}));
});

it('rejects a deleted user with 401 UNAUTHORIZED', async () => {
  users.findById.mockResolvedValue(null);
  const next = await run(userReq());
  expect(next).toHaveBeenCalledWith(expect.objectContaining({statusCode: 401, code: 'UNAUTHORIZED'}));
});

it('requireRole("manager") rejects an employee with 403 FORBIDDEN', () => {
  const next = jest.fn();
  requireRole('manager')({member: {userId: 'u1', role: 'employee', workspaceId: 'w1'}} as any, {} as any, next);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({statusCode: 403, code: 'FORBIDDEN'}));
});

it('requireRole("manager") lets a manager through', () => {
  const next = jest.fn();
  requireRole('manager')({member: {userId: 'u1', role: 'manager', workspaceId: 'w1'}} as any, {} as any, next);
  expect(next).toHaveBeenCalledWith();
});

it('login rejects a deactivated user with 403 ACCOUNT_DEACTIVATED even with the right password', async () => {
  const passwordHash = await bcrypt.hash('Passw0rd!', 4);
  users.findByEmail.mockResolvedValue(dbUser({isVerified: true, passwordHash, status: 'deactivated'}));
  admins.findByEmailOrUsername.mockResolvedValue(null);
  await expect(authService.login('a@b.co', 'Passw0rd!')).rejects.toMatchObject({
    statusCode: 403,
    code: 'ACCOUNT_DEACTIVATED'
  });
});

it('getMe returns role and workspace; 401 when the user is gone', async () => {
  users.findById.mockResolvedValue(dbUser({firstName: 'A', lastName: 'L', email: 'a@b.co'}));
  workspaces.findById.mockResolvedValue({id: 'w1', name: 'Dynamic VA'} as any);
  await expect(authService.getMe('u1')).resolves.toEqual({
    id: 'u1', type: 'user', role: 'employee', firstName: 'A', lastName: 'L',
    email: 'a@b.co', workspace: {id: 'w1', name: 'Dynamic VA'}
  });
  users.findById.mockResolvedValue(null);
  await expect(authService.getMe('u1')).rejects.toMatchObject({statusCode: 401});
});
