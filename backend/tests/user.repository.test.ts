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
