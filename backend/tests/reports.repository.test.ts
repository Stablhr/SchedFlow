import {taskRepository} from '../api/repositories/task.repository';
import {TaskModel} from '../api/models/Task.model';

jest.mock('../api/models/Task.model', () => ({TaskModel: {find: jest.fn(), countDocuments: jest.fn()}}));
const model = jest.mocked(TaskModel) as any;
const WS = '507f1f77bcf86cd7994390aa';

beforeEach(() => jest.resetAllMocks());

it('listVerifiedBetween is workspace-scoped, includes archived, half-open range, oldest first', async () => {
  const chain: any = {sort: jest.fn().mockReturnThis(), exec: jest.fn().mockResolvedValue([])};
  model.find.mockReturnValue(chain);
  const from = new Date('2026-12-07T00:00:00Z');
  const to = new Date('2026-12-14T00:00:00Z');
  await taskRepository.listVerifiedBetween(WS, from, to);
  expect(model.find).toHaveBeenCalledWith({workspaceId: WS, verifiedAt: {$gte: from, $lt: to}});
  expect(chain.sort).toHaveBeenCalledWith({verifiedAt: 1});
});

it('countSubmitted counts current submitted tasks of the workspace only', async () => {
  model.countDocuments.mockReturnValue({exec: jest.fn().mockResolvedValue(3)});
  expect(await taskRepository.countSubmitted(WS)).toBe(3);
  expect(model.countDocuments).toHaveBeenCalledWith({workspaceId: WS, status: 'submitted', archivedAt: null});
});
