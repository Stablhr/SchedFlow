import {TaskModel} from '../api/models/Task.model';
import {taskService} from '../api/services/task.service';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {activityRepository} from '../api/repositories/activity.repository';

jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findActiveInWorkspace: jest.fn(), findInWorkspace: jest.fn()}}));
jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {create: jest.fn(), listActiveByBoard: jest.fn(), findInWorkspace: jest.fn(), save: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({
  userRepository: {findActiveEmployee: jest.fn(), findById: jest.fn()}
}));
jest.mock('../api/repositories/submission.repository', () => ({submissionRepository: {listByTask: async () => []}}));
jest.mock('../api/repositories/activity.repository', () => ({
  activityRepository: {create: jest.fn(), listByTask: jest.fn()}
}));

const boards = jest.mocked(boardRepository);
const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const activity = jest.mocked(activityRepository);

const ID = '507f1f77bcf86cd799439011';
const BOARD = '507f1f77bcf86cd799439012';
const ASSIGNEE = '507f1f77bcf86cd799439013';
const member = {userId: 'm1', role: 'manager' as const, workspaceId: 'w1'};
const dto = {
  boardId: BOARD,
  title: 'Ship it',
  description: '',
  assigneeId: ASSIGNEE,
  dueDate: '2026-12-31',
  priority: 'medium' as const,
  checklist: [{text: 'a'}, {text: 'b'}],
  attachmentRequired: false
};

beforeEach(() => {
  jest.resetAllMocks();
  tasks.create.mockImplementation(async (d: any) => ({id: ID, lastActivityAt: new Date(), ...d}) as any);
});

// Guard: TZ comes from tests/globalSetup.js; fail loudly if it did not apply.
it('runs under Asia/Manila (UTC+8)', () => {
  expect(new Date(2026, 11, 31).getTimezoneOffset()).toBe(-480);
});

describe('create', () => {
  it('creates the task and writes one created event', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: BOARD, name: 'Web'} as any);
    users.findActiveEmployee.mockResolvedValue({id: ASSIGNEE, firstName: 'Ann', lastName: 'Lee'} as any);
    const task = await taskService.create(member, dto);
    expect(tasks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: 'w1',
        createdBy: 'm1',
        status: 'not_started',
        checklist: [
          {text: 'a', done: false},
          {text: 'b', done: false}
        ]
      })
    );
    expect(activity.create).toHaveBeenCalledTimes(1);
    expect(activity.create).toHaveBeenCalledWith(
      expect.objectContaining({type: 'created', taskId: ID, actorId: 'm1', workspaceId: 'w1'})
    );
    expect(task.assignee).toEqual({id: ASSIGNEE, name: 'Ann Lee', needsReassigning: false});
    expect(task.selfAdded).toBe(false);
  });

  it('stores the due date at UTC midnight and returns it unchanged', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: BOARD, name: 'Web'} as any);
    users.findActiveEmployee.mockResolvedValue({id: ASSIGNEE, firstName: 'Ann', lastName: 'Lee'} as any);
    const task = await taskService.create(member, dto);
    expect(tasks.create.mock.calls[0][0].dueDate).toEqual(new Date('2026-12-31T00:00:00.000Z'));
    expect(task.dueDate).toBe('2026-12-31');
  });

  it('404 when the board is missing or foreign', async () => {
    boards.findActiveInWorkspace.mockResolvedValue(null);
    await expect(taskService.create(member, dto)).rejects.toMatchObject({statusCode: 404, code: 'NOT_FOUND'});
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('400 INVALID_ASSIGNEE when the assignee is not an active employee here', async () => {
    boards.findActiveInWorkspace.mockResolvedValue({id: BOARD} as any);
    users.findActiveEmployee.mockResolvedValue(null);
    await expect(taskService.create(member, dto)).rejects.toMatchObject({statusCode: 400, code: 'INVALID_ASSIGNEE'});
    expect(tasks.create).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
  });
});

describe('get', () => {
  it('404 for a task in another workspace', async () => {
    tasks.findInWorkspace.mockResolvedValue(null);
    await expect(taskService.get('w1', ID)).rejects.toMatchObject({statusCode: 404});
    expect(tasks.findInWorkspace).toHaveBeenCalledWith(ID, 'w1');
  });

  it('404 for a malformed id without a lookup', async () => {
    await expect(taskService.get('w1', 'abc')).rejects.toMatchObject({statusCode: 404});
    expect(tasks.findInWorkspace).not.toHaveBeenCalled();
  });

  it('returns history newest first with one user lookup per distinct actor', async () => {
    tasks.findInWorkspace.mockResolvedValue({
      id: ID,
      boardId: BOARD,
      assigneeId: ASSIGNEE,
      createdBy: 'm1',
      title: 't',
      description: '',
      priority: 'low',
      status: 'not_started',
      dueDate: new Date('2026-12-31T00:00:00Z'),
      checklist: [{text: 'a', done: true}],
      attachmentRequired: false,
      lastActivityAt: new Date(),
      archivedAt: new Date('2026-12-01')
    } as any);
    boards.findInWorkspace.mockResolvedValue({id: BOARD, name: 'Old'} as any);
    users.findById.mockImplementation(async (id: string) => ({id, firstName: id, lastName: 'X'}) as any);
    activity.listByTask.mockResolvedValue([
      {id: 'e2', type: 'edited', at: new Date(), actorId: 'm1', meta: {fields: ['title']}},
      {id: 'e1', type: 'created', at: new Date(), actorId: 'm1'}
    ] as any);
    const {task, history} = await taskService.get('w1', ID);
    expect(task.progress).toEqual({done: 1, total: 1});
    expect(history.map((h) => h.id)).toEqual(['e2', 'e1']);
    expect(history[0].actor).toEqual({id: 'm1', name: 'm1 X'});
    expect(users.findById.mock.calls.filter(([id]) => id === 'm1')).toHaveLength(1);
  });
});

describe('update / reassign / archive', () => {
  const OLD = new Date('2026-01-01T00:00:00Z');
  const E1 = '507f1f77bcf86cd799439021';
  const E2 = '507f1f77bcf86cd799439022';
  const open = (extra: object = {}) =>
    ({
      id: ID,
      boardId: BOARD,
      assigneeId: E1,
      createdBy: 'm1',
      title: 't',
      description: '',
      priority: 'low',
      status: 'not_started',
      dueDate: new Date('2026-12-31T00:00:00Z'),
      checklist: [],
      attachmentRequired: false,
      lastActivityAt: OLD,
      archivedAt: null,
      ...extra
    }) as any;
  beforeEach(() => {
    boards.findInWorkspace.mockResolvedValue({id: BOARD, name: 'Web'} as any);
    users.findById.mockImplementation(async (id: string) => ({id, firstName: id === E1 ? 'Ben' : 'Carla', lastName: 'L'}) as any);
  });

  it('update changing only priority saves and writes edited with that field', async () => {
    const t = open();
    tasks.findInWorkspace.mockResolvedValue(t);
    const {task} = await taskService.update(member, ID, {priority: 'high', title: 't'});
    expect(t.priority).toBe('high');
    expect(t.lastActivityAt).not.toEqual(OLD);
    expect(tasks.save).toHaveBeenCalledWith(t);
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'edited', meta: {fields: ['priority']}}));
    expect(task.priority).toBe('high');
  });

  it('update with identical values does not save or write an event', async () => {
    const t = open();
    tasks.findInWorkspace.mockResolvedValue(t);
    await taskService.update(member, ID, {title: 't', dueDate: '2026-12-31', checklist: []});
    expect(tasks.save).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
    expect(t.lastActivityAt).toBe(OLD);
  });

  it.each([
    ['update', (m: typeof member) => taskService.update(m, ID, {title: 'x'})],
    ['reassign', (m: typeof member) => taskService.reassign(m, ID, E2)],
    ['archive', (m: typeof member) => taskService.archive(m, ID)]
  ])('%s on an archived task -> 409 TASK_ARCHIVED', async (_n, run) => {
    tasks.findInWorkspace.mockResolvedValue(open({archivedAt: OLD}));
    await expect(run(member)).rejects.toMatchObject({statusCode: 409, code: 'TASK_ARCHIVED'});
    expect(tasks.save).not.toHaveBeenCalled();
  });

  it('reassign to an invalid assignee -> 400 and task unchanged', async () => {
    const t = open();
    tasks.findInWorkspace.mockResolvedValue(t);
    users.findActiveEmployee.mockResolvedValue(null);
    await expect(taskService.reassign(member, ID, E2)).rejects.toMatchObject({statusCode: 400, code: 'INVALID_ASSIGNEE'});
    expect(t.assigneeId).toBe(E1);
    expect(tasks.save).not.toHaveBeenCalled();
  });

  it('reassign stores ids and display names in the event', async () => {
    const t = open();
    tasks.findInWorkspace.mockResolvedValue(t);
    users.findActiveEmployee.mockResolvedValue({id: E2, firstName: 'Carla', lastName: 'L'} as any);
    const {task} = await taskService.reassign(member, ID, E2);
    expect(activity.create).toHaveBeenCalledWith(
      expect.objectContaining({type: 'reassigned', meta: {from: E1, to: E2, fromName: 'Ben L', toName: 'Carla L'}})
    );
    expect(task.assignee.id).toBe(E2);
  });

  it('reassign to the same assignee writes nothing', async () => {
    tasks.findInWorkspace.mockResolvedValue(open());
    users.findActiveEmployee.mockResolvedValue({id: E1, firstName: 'Ben', lastName: 'L'} as any);
    await taskService.reassign(member, ID, E1);
    expect(tasks.save).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
  });

  it('archive sets archivedAt and writes archived', async () => {
    const t = open();
    tasks.findInWorkspace.mockResolvedValue(t);
    await taskService.archive(member, ID);
    expect(t.archivedAt).toBeInstanceOf(Date);
    expect(tasks.save).toHaveBeenCalledWith(t);
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'archived'}));
  });
});

describe('manager checklist merge', () => {
  it('keeps done for unchanged texts, false for new, and server ignores client done', async () => {
    const t: any = {id: ID, boardId: BOARD, assigneeId: ASSIGNEE, status: 'not_started', archivedAt: null, checklist: [{text: 'a', done: true}, {text: 'b', done: false}], description: ''};
    tasks.findInWorkspace.mockResolvedValue(t);
    await taskService.update(member, ID, {checklist: [{text: 'a', done: false}, {text: 'c'}]});
    expect(t.checklist).toEqual([{text: 'a', done: true}, {text: 'c', done: false}]);
  });
  it('duplicate texts consume existing done flags once, in order', async () => {
    const t: any = {id: ID, boardId: BOARD, assigneeId: ASSIGNEE, status: 'not_started', archivedAt: null, checklist: [{text: 'a', done: true}], description: ''};
    tasks.findInWorkspace.mockResolvedValue(t);
    await taskService.update(member, ID, {checklist: [{text: 'a'}, {text: 'a'}]});
    expect(t.checklist).toEqual([{text: 'a', done: true}, {text: 'a', done: false}]);
  });
  it('a done-only difference is not an edit', async () => {
    const t: any = {id: ID, boardId: BOARD, assigneeId: ASSIGNEE, status: 'not_started', archivedAt: null, checklist: [{text: 'a', done: true}], description: ''};
    tasks.findInWorkspace.mockResolvedValue(t);
    await taskService.update(member, ID, {checklist: [{text: 'a'}]});
    expect(tasks.save).not.toHaveBeenCalled();
  });
});

describe('manager checklist merge on a real document', () => {
  it('merges done by text from mongoose subdocuments and lists checklist as edited', async () => {
    const doc = new TaskModel({
      workspaceId: '507f1f77bcf86cd799439014',
      boardId: BOARD,
      title: 't',
      assigneeId: ASSIGNEE,
      createdBy: ASSIGNEE,
      checklist: [{text: 'a', done: true}, {text: 'b', done: false}]
    });
    tasks.findInWorkspace.mockResolvedValue(doc);
    tasks.save.mockResolvedValue(doc);
    boards.findInWorkspace.mockResolvedValue({name: 'Web'} as any);
    users.findById.mockResolvedValue(null as any);
    activity.listByTask.mockResolvedValue([]);
    await taskService.update(member, doc.id, {checklist: [{text: 'a'}, {text: 'c'}]});
    expect(doc.checklist.map((c) => ({text: c.text, done: c.done}))).toEqual([
      {text: 'a', done: true},
      {text: 'c', done: false}
    ]);
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'edited', meta: {fields: ['checklist']}}));
  });
});
