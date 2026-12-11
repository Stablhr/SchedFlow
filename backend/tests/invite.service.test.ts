import {createHash} from 'crypto';
import {inviteService} from '../api/services/invite.service';
import {acceptInviteDto} from '../api/dtos/invite.dto';
import {inviteRepository} from '../api/repositories/invite.repository';
import {userRepository} from '../api/repositories/user.repository';
import {workspaceRepository} from '../api/repositories/workspace.repository';
import {emailService} from '../api/services/email.service';

jest.mock('../api/repositories/invite.repository', () => ({
  inviteRepository: {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findPendingByEmail: jest.fn(),
    findByIdInWorkspace: jest.fn(),
    listPending: jest.fn(),
    revoke: jest.fn(),
    revokePendingByEmail: jest.fn(),
    markAccepted: jest.fn(),
    deleteById: jest.fn()
  }
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findByEmail: jest.fn(), create: jest.fn(), findById: jest.fn(), joinViaInvite: jest.fn()}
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
const mockedEmail = jest.mocked(emailService);

const manager = {userId: 'u1', role: 'manager' as const, workspaceId: 'w1'};
const dto = {email: 'Ana@X.com', firstName: 'Ana', lastName: 'Reyes'};
const dbInvite = (over = {}) =>
  ({
    id: 'i1',
    workspaceId: 'w1',
    email: 'ana@x.com',
    firstName: 'Ana',
    lastName: 'Reyes',
    expiresAt: new Date(Date.now() + 864e5),
    acceptedAt: null,
    revokedAt: null,
    ...over
  }) as any;

beforeEach(() => {
  jest.resetAllMocks();
  workspaces.findById.mockResolvedValue({name: 'Acme'} as any);
  users.findByEmail.mockResolvedValue(null);
  invites.findPendingByEmail.mockResolvedValue(null);
  invites.create.mockImplementation(async (d: any) => ({id: 'i1', ...d}) as any);
});

const reject = async (p: Promise<unknown>, statusCode: number, code: string) => {
  await expect(p).rejects.toMatchObject({statusCode, code});
};

describe('create', () => {
  it('stores only a hash and emails a link with the raw token', async () => {
    await inviteService.create(manager, dto);
    const saved = invites.create.mock.calls[0][0] as any;
    const html = mockedEmail.sendEmail.mock.calls[0][0].html as string;
    const raw = /token=([a-f0-9]{64})/.exec(html)![1];
    expect(saved.tokenHash).toBe(createHash('sha256').update(raw).digest('hex'));
    expect(saved.email).toBe('ana@x.com');
    expect(saved.expiresAt.getTime() - Date.now()).toBeGreaterThan(7 * 864e5 - 5000);
    expect(JSON.stringify(saved)).not.toContain(raw);
  });

  it('allows an existing account in another workspace or none, and sends the email', async () => {
    users.findByEmail.mockResolvedValue({id: 'u9', workspaceId: 'w2'} as any);
    await inviteService.create(manager, dto);
    expect(mockedEmail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('rejects an existing member of this workspace (409 ALREADY_MEMBER) and sends nothing', async () => {
    users.findByEmail.mockResolvedValue({id: 'u9', workspaceId: 'w1'} as any);
    await reject(inviteService.create(manager, dto), 409, 'ALREADY_MEMBER');
    expect(mockedEmail.sendEmail).not.toHaveBeenCalled();
    expect(invites.create).not.toHaveBeenCalled();
  });

  it('rejects an email with a pending invite in another workspace (409 ALREADY_INVITED)', async () => {
    invites.findPendingByEmail.mockResolvedValue(dbInvite({workspaceId: 'w2'}));
    await reject(inviteService.create(manager, dto), 409, 'ALREADY_INVITED');
    expect(mockedEmail.sendEmail).not.toHaveBeenCalled();
  });

  it('re-inviting in the same workspace revokes the old pending invite and sends a new one', async () => {
    invites.findPendingByEmail.mockResolvedValue(dbInvite({id: 'old'}));
    await inviteService.create(manager, dto);
    expect(invites.revoke).toHaveBeenCalledWith('old');
    expect(mockedEmail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('deletes the invite and rethrows when the email fails to send', async () => {
    const boom = new Error('smtp down');
    mockedEmail.sendEmail.mockRejectedValue(boom);
    await expect(inviteService.create(manager, dto)).rejects.toBe(boom);
    expect(invites.deleteById).toHaveBeenCalledWith('i1');
  });
});

describe('revoke', () => {
  it('with an invite from another workspace throws 404 NOT_FOUND', async () => {
    invites.findByIdInWorkspace.mockResolvedValue(null);
    await reject(inviteService.revoke('w1', '5f1d7f3b9c9d440000a1b2c3'), 404, 'NOT_FOUND');
    expect(invites.findByIdInWorkspace).toHaveBeenCalledWith('5f1d7f3b9c9d440000a1b2c3', 'w1');
    expect(invites.revoke).not.toHaveBeenCalled();
  });

  it('with a malformed id throws 404 NOT_FOUND without querying', async () => {
    await reject(inviteService.revoke('w1', 'abc'), 404, 'NOT_FOUND');
    expect(invites.findByIdInWorkspace).not.toHaveBeenCalled();
  });

  it('revokes an invite in the workspace', async () => {
    invites.findByIdInWorkspace.mockResolvedValue(dbInvite());
    await inviteService.revoke('w1', '5f1d7f3b9c9d440000a1b2c3');
    expect(invites.revoke).toHaveBeenCalledWith('i1');
  });
});

describe('lookup', () => {
  it.each([
    ['unknown', null],
    ['revoked', dbInvite({revokedAt: new Date()})],
    ['accepted', dbInvite({acceptedAt: new Date()})],
    ['revoked and expired', dbInvite({revokedAt: new Date(), expiresAt: new Date(0)})]
  ])('%s token throws 400 INVITE_INVALID', async (_n, invite) => {
    invites.findByTokenHash.mockResolvedValue(invite);
    await reject(inviteService.lookup('a'.repeat(64)), 400, 'INVITE_INVALID');
  });

  it('an expired token throws 410 INVITE_EXPIRED', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite({expiresAt: new Date(Date.now() - 1000)}));
    await reject(inviteService.lookup('a'.repeat(64)), 410, 'INVITE_EXPIRED');
  });

  it('a missing workspace throws 400 INVITE_INVALID', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    workspaces.findById.mockResolvedValue(null);
    await reject(inviteService.lookup('a'.repeat(64)), 400, 'INVITE_INVALID');
  });

  it('looks up by hash and returns the invite details', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    const raw = 'b'.repeat(64);
    await expect(inviteService.lookup(raw)).resolves.toEqual({
      email: 'ana@x.com',
      firstName: 'Ana',
      workspaceName: 'Acme',
      hasAccount: false
    });
    expect(invites.findByTokenHash).toHaveBeenCalledWith(createHash('sha256').update(raw).digest('hex'));
  });
});

describe('lookup hasAccount', () => {
  it('is true when the email has an account', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    users.findByEmail.mockResolvedValue({id: 'u9'} as any);
    await expect(inviteService.lookup('a'.repeat(64))).resolves.toMatchObject({hasAccount: true});
  });
});

describe('join', () => {
  const T = 'a'.repeat(64);
  beforeEach(() => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    users.findById.mockResolvedValue({id: 'u9', email: 'ana@x.com', status: 'active'} as any);
    users.joinViaInvite.mockResolvedValue({} as any);
  });

  it('sets the workspace and marks the invite accepted', async () => {
    await expect(inviteService.join('u9', T)).resolves.toEqual({workspaceName: 'Acme'});
    expect(users.joinViaInvite).toHaveBeenCalledWith('u9', 'w1');
    expect(invites.markAccepted).toHaveBeenCalledWith('i1');
    expect(invites.revokePendingByEmail).toHaveBeenCalledWith('ana@x.com', 'i1');
  });

  it('403 INVITE_WRONG_ACCOUNT on an email mismatch, invite untouched', async () => {
    users.findById.mockResolvedValue({id: 'u9', email: 'bob@x.com', status: 'active'} as any);
    await reject(inviteService.join('u9', T), 403, 'INVITE_WRONG_ACCOUNT');
    expect(users.joinViaInvite).not.toHaveBeenCalled();
    expect(invites.markAccepted).not.toHaveBeenCalled();
    expect(invites.revokePendingByEmail).not.toHaveBeenCalled();
  });

  it('409 LEAVE_WORKSPACE_FIRST when the atomic update matches nothing', async () => {
    users.joinViaInvite.mockResolvedValue(null);
    await reject(inviteService.join('u9', T), 409, 'LEAVE_WORKSPACE_FIRST');
    expect(invites.markAccepted).not.toHaveBeenCalled();
    expect(invites.revokePendingByEmail).not.toHaveBeenCalled();
  });

  it('403 ACCOUNT_DEACTIVATED and 401 for missing user', async () => {
    users.findById.mockResolvedValue({id: 'u9', email: 'ana@x.com', status: 'deactivated'} as any);
    await reject(inviteService.join('u9', T), 403, 'ACCOUNT_DEACTIVATED');
    users.findById.mockResolvedValue(null);
    await reject(inviteService.join('u9', T), 401, 'UNAUTHORIZED');
  });

  it('410 for an expired invite', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite({expiresAt: new Date(0)}));
    await reject(inviteService.join('u9', T), 410, 'INVITE_EXPIRED');
  });
});

describe('accept', () => {
  it('creates a verified, active employee in the invite workspace and marks it accepted', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    users.create.mockResolvedValue({} as any);
    await expect(inviteService.accept('a'.repeat(64), 'Str0ng!pass')).resolves.toEqual({email: 'ana@x.com'});
    expect(invites.revokePendingByEmail).toHaveBeenCalledWith('ana@x.com', 'i1');
    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ana@x.com',
        role: 'employee',
        workspaceId: 'w1',
        isVerified: true,
        status: 'active',
        firstName: 'Ana',
        lastName: 'Reyes'
      })
    );
    expect((users.create.mock.calls[0][0] as any).passwordHash).not.toBe('Str0ng!pass');
    expect(invites.markAccepted).toHaveBeenCalledWith('i1');
  });

  it('throws 409 EMAIL_EXISTS on a duplicate-key race and neither revokes nor accepts the invite', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    users.create.mockRejectedValue(Object.assign(new Error('dup'), {code: 11000}));
    await reject(inviteService.accept('a'.repeat(64), 'Str0ng!pass'), 409, 'EMAIL_EXISTS');
    expect(invites.markAccepted).not.toHaveBeenCalled();
    expect(invites.revoke).not.toHaveBeenCalled();
  });

  it('409 EMAIL_EXISTS when the email already has an account; no create, invite not revoked', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite());
    users.findByEmail.mockResolvedValue({id: 'u9'} as any);
    await reject(inviteService.accept('a'.repeat(64), 'Str0ng!pass'), 409, 'EMAIL_EXISTS');
    expect(users.create).not.toHaveBeenCalled();
    expect(invites.revoke).not.toHaveBeenCalled();
  });

  it('rejects an accepted invite with 400 INVITE_INVALID', async () => {
    invites.findByTokenHash.mockResolvedValue(dbInvite({acceptedAt: new Date()}));
    await reject(inviteService.accept('a'.repeat(64), 'Str0ng!pass'), 400, 'INVITE_INVALID');
    expect(users.create).not.toHaveBeenCalled();
  });
});

describe('listPending', () => {
  it('maps invites to the public shape', async () => {
    invites.listPending.mockResolvedValue([dbInvite()]);
    const [v] = await inviteService.listPending('w1');
    expect(Object.keys(v).sort()).toEqual(['email', 'expiresAt', 'firstName', 'id', 'lastName']);
  });
});

describe('acceptInviteDto', () => {
  it('rejects a weak password', () => {
    expect(acceptInviteDto.safeParse({token: 'a'.repeat(64), password: 'password'}).success).toBe(false);
  });
});
