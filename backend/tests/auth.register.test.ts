import {authService} from '../api/services/auth.service';
import {userRepository} from '../api/repositories/user.repository';
import {registerDto} from '../api/dtos/auth.dto';
import {workspaceRepository} from '../api/repositories/workspace.repository';

jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findByEmail: jest.fn(), create: jest.fn()}
}));

jest.mock('../api/repositories/workspace.repository', () => ({
  workspaceRepository: {create: jest.fn(), deleteById: jest.fn()}
}));

jest.mock('../api/services/email.service', () => ({
  emailService: {sendEmail: jest.fn()}
}));

const mockedUsers = jest.mocked(userRepository);
const mockedWorkspaces = jest.mocked(workspaceRepository);

const validInput = {
  firstName: 'Ann',
  lastName: 'Lee',
  email: 'ann@example.com',
  password: 'Passw0rd!',
  username: 'ann',
  role: 'manager' as const,
  workspaceName: 'Dynamic VA'
};

beforeEach(() => jest.resetAllMocks());

it('creates a workspace owned by the new manager', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedUsers.create.mockImplementation(async d => ({...d, id: String(d._id)}) as any);
  mockedWorkspaces.create.mockImplementation(async d => d as any);

  await authService.register({...validInput, workspaceName: 'Dynamic VA'});

  const ws = mockedWorkspaces.create.mock.calls[0][0];
  const user = mockedUsers.create.mock.calls[0][0];
  expect(ws.name).toBe('Dynamic VA');
  expect(String(ws.ownerId)).toBe(String(user._id));
  expect(String(user.workspaceId)).toBe(String(ws._id));
  expect(user.role).toBe('manager');
});

it('rejects a taken email without creating a workspace', async () => {
  mockedUsers.findByEmail.mockResolvedValue({id: 'u1'} as any);
  await expect(authService.register({...validInput, workspaceName: 'X'}))
    .rejects.toMatchObject({statusCode: 409, code: 'EMAIL_EXISTS'});
  expect(mockedWorkspaces.create).not.toHaveBeenCalled();
});

it('removes the workspace if creating the user fails', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedWorkspaces.create.mockImplementation(async d => d as any);
  mockedUsers.create.mockRejectedValue(Object.assign(new Error('dup'), {code: 11000, keyValue: {email: 'a'}}));
  await expect(authService.register({...validInput, workspaceName: 'X'})).rejects.toBeDefined();
  expect(mockedWorkspaces.deleteById).toHaveBeenCalled();
});

it('gives a new workspace a join code', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedUsers.create.mockImplementation(async d => ({...d, id: String(d._id)}) as any);
  mockedWorkspaces.create.mockImplementation(async d => d as any);
  await authService.register(validInput);
  expect(mockedWorkspaces.create.mock.calls[0][0].joinCode).toMatch(/^[A-Z2-9]{6}$/);
});

it('creates an employee with no workspace', async () => {
  mockedUsers.findByEmail.mockResolvedValue(null);
  mockedUsers.create.mockImplementation(async d => ({...d, id: String(d._id)}) as any);
  await authService.register({...validInput, role: 'employee', workspaceName: undefined});
  expect(mockedWorkspaces.create).not.toHaveBeenCalled();
  const user = mockedUsers.create.mock.calls[0][0];
  expect(user.role).toBe('employee');
  expect(user.workspaceId).toBeNull();
});

describe('registerDto role', () => {
  const base = {firstName: 'A', lastName: 'B', email: 'a@x.com', password: 'Passw0rd!', username: 'a'};
  it('employee needs no workspaceName', () => {
    expect(registerDto.safeParse({...base, role: 'employee'}).success).toBe(true);
  });
  it('manager without workspaceName is rejected', () => {
    expect(registerDto.safeParse({...base, role: 'manager'}).success).toBe(false);
  });
  it('missing role is rejected', () => {
    expect(registerDto.safeParse({...base, workspaceName: 'W'}).success).toBe(false);
  });
});
