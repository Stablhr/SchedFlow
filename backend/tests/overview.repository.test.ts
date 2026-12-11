import {taskRepository} from '../api/repositories/task.repository';
import {TaskModel} from '../api/models/Task.model';

jest.mock('../api/models/Task.model', () => ({TaskModel: {find: jest.fn(), countDocuments: jest.fn(), aggregate: jest.fn()}}));
const model = jest.mocked(TaskModel) as any;
const WS = '507f1f77bcf86cd7994390aa';

beforeEach(() => jest.resetAllMocks());

it('listOpen excludes archived and verified, scoped to the workspace', async () => {
  const chain: any = {sort: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), exec: jest.fn().mockResolvedValue([])};
  model.find.mockReturnValue(chain);
  await taskRepository.listOpen(WS);
  expect(model.find).toHaveBeenCalledWith({workspaceId: WS, archivedAt: null, status: {$ne: 'verified'}});
  expect(chain.limit).toHaveBeenCalledWith(500);
});

it('countVerifiedBetween includes archived tasks and uses a half-open range', async () => {
  model.countDocuments.mockReturnValue({exec: jest.fn().mockResolvedValue(4)});
  const from = new Date('2026-12-07T00:00:00Z');
  const to = new Date('2026-12-14T00:00:00Z');
  expect(await taskRepository.countVerifiedBetween(WS, from, to)).toBe(4);
  expect(model.countDocuments).toHaveBeenCalledWith({workspaceId: WS, verifiedAt: {$gte: from, $lt: to}});
});

it('statsByAssignee skips the query for no members and maps rows', async () => {
  expect(await taskRepository.statsByAssignee(WS, [])).toEqual(new Map());
  expect(model.aggregate).not.toHaveBeenCalled();
  const last = new Date();
  model.aggregate.mockResolvedValue([{_id: '507f1f77bcf86cd799439013', active: 2, last}]);
  const m = await taskRepository.statsByAssignee(WS, ['507f1f77bcf86cd799439013']);
  expect(m.get('507f1f77bcf86cd799439013')).toEqual({active: 2, last});
  const match = model.aggregate.mock.calls[0][0][0].$match;
  expect(match.archivedAt).toBeNull();
  expect(String(match.workspaceId)).toBe(WS);
});
