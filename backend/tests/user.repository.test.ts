import {UserModel} from '../api/models/User.model';
import {userRepository} from '../api/repositories/user.repository';

describe('listPendingJoinRequests', () => {
  it('only lists active, workspace-less employees with an open request', async () => {
    const exec = jest.fn().mockResolvedValue([]);
    const sort = jest.fn().mockReturnValue({exec});
    const find = jest.spyOn(UserModel, 'find').mockReturnValue({sort} as never);
    await userRepository.listPendingJoinRequests('ws1');
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'employee',
        workspaceId: null,
        status: 'active',
        'joinRequest.workspaceId': 'ws1',
        'joinRequest.declinedAt': null
      })
    );
    find.mockRestore();
  });
});

describe('member guard filters', () => {
  it('setStatus only matches an employee of the given workspace (never a manager or someone elsewhere)', async () => {
    const spy = jest.spyOn(UserModel, 'findOneAndUpdate').mockReturnValue({exec: jest.fn().mockResolvedValue(null)} as never);
    await userRepository.setStatus('u1', 'w1', 'deactivated');
    expect(spy).toHaveBeenCalledWith({_id: 'u1', workspaceId: 'w1', role: 'employee'}, {status: 'deactivated'}, {new: true});
    spy.mockRestore();
  });

  it('leaveWorkspace requires an active employee', async () => {
    const spy = jest.spyOn(UserModel, 'updateOne').mockReturnValue({exec: jest.fn()} as never);
    await userRepository.leaveWorkspace('u1');
    expect(spy).toHaveBeenCalledWith({_id: 'u1', role: 'employee', status: 'active'}, {$set: {workspaceId: null}});
    spy.mockRestore();
  });
});
