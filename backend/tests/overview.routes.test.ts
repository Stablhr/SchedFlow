import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';

jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {listOpen: jest.fn(), countVerifiedBetween: jest.fn(), statsByAssignee: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({userRepository: {findById: jest.fn(), listActiveEmployees: jest.fn()}}));

const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);

const CSRF = 'csrf-test-token';
const WS = '507f1f77bcf86cd7994390aa';
const BOSS = '507f1f77bcf86cd799439012';
const EMP = '507f1f77bcf86cd799439013';
const EMP2 = '507f1f77bcf86cd799439014';
const GONE = '507f1f77bcf86cd799439015';
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const get = (qs: string, as = BOSS) =>
  request(app).get(`/api/overview${qs}`).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(as)}`);

const FROM = '2026-12-07T00:00:00.000Z';
const TO = '2026-12-14T00:00:00.000Z';
const Q = `?from=${FROM}&to=${TO}`;
const person = (id: string, firstName: string, lastName: string) => ({id, firstName, lastName});
const taskDoc = (over: object = {}) =>
  ({
    id: '507f1f77bcf86cd799439011', boardId: '507f1f77bcf86cd799439011', assigneeId: EMP, createdBy: BOSS, title: 't', priority: 'low',
    status: 'in_progress', dueDate: null, checklist: [], lastActivityAt: new Date('2026-12-10T10:00:00Z'), archivedAt: null, ...over
  }) as any;

beforeEach(() => {
  jest.resetAllMocks();
  users.findById.mockImplementation(async (id: string) =>
    id === GONE ? (person(GONE, 'Gone', 'Dev') as any) : ({id, role: id === BOSS ? 'manager' : 'employee', workspaceId: WS, status: 'active', firstName: 'Ann', lastName: 'Lee'} as any));
  users.listActiveEmployees.mockResolvedValue([]);
  tasks.listOpen.mockResolvedValue([]);
  tasks.countVerifiedBetween.mockResolvedValue(0);
  tasks.statsByAssignee.mockResolvedValue(new Map());
});

describe('GET /api/overview', () => {
  it('returns open tasks, verified count and members', async () => {
    users.listActiveEmployees.mockResolvedValue([person(EMP2, 'Zed', 'Roe'), person(EMP, 'Amy', 'Poe')] as any);
    tasks.listOpen.mockResolvedValue([taskDoc()]);
    tasks.countVerifiedBetween.mockResolvedValue(3);
    tasks.statsByAssignee.mockResolvedValue(new Map([[EMP, {active: 2, last: new Date('2026-12-10T10:00:00Z')}]]));
    const res = await get(Q);
    expect(res.status).toBe(200);
    expect(res.body.verifiedCount).toBe(3);
    expect(res.body.openTasks).toHaveLength(1);
    expect(res.body.openTasks[0]).toMatchObject({status: 'in_progress', assignee: {id: EMP}});
    expect(res.body.members).toEqual([
      {userId: EMP, name: 'Amy Poe', activeTaskCount: 2, lastActivityAt: '2026-12-10T10:00:00.000Z'},
      {userId: EMP2, name: 'Zed Roe', activeTaskCount: 0, lastActivityAt: null}
    ]);
    expect(tasks.statsByAssignee).toHaveBeenCalledWith(WS, [EMP2, EMP]);
  });

  it('passes workspace and range to the repository', async () => {
    await get(Q);
    expect(tasks.countVerifiedBetween).toHaveBeenCalledWith(WS, new Date(FROM), new Date(TO));
    expect(tasks.listOpen).toHaveBeenCalledWith(WS);
  });

  it('keeps open tasks of someone who is no longer an active member', async () => {
    tasks.listOpen.mockResolvedValue([taskDoc({assigneeId: GONE})]);
    const res = await get(Q);
    expect(res.body.openTasks[0].assignee).toEqual({id: GONE, name: 'Gone Dev', needsReassigning: true});
    expect(res.body.members).toEqual([]);
  });

  it('403 for an employee', async () => {
    const res = await get(Q, EMP);
    expect(res.status).toBe(403);
    expect(tasks.listOpen).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', ''],
    ['no to', `?from=${FROM}`],
    ['not a date', `?from=x&to=${TO}`],
    ['reversed', `?from=${TO}&to=${FROM}`],
    ['equal', `?from=${FROM}&to=${FROM}`],
    ['over 31 days', `?from=${FROM}&to=2027-01-08T00:00:00.000Z`],
    ['extra key', `${Q}&x=1`]
  ])('400 for %s range', async (_n, qs) => {
    const res = await get(qs);
    expect(res.status).toBe(400);
    expect(tasks.listOpen).not.toHaveBeenCalled();
  });

  it('accepts exactly 31 days and offset datetimes', async () => {
    expect((await get('?from=2026-12-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z')).status).toBe(200);
    expect((await get('?from=2026-12-07T00:00:00%2B08:00&to=2026-12-14T00:00:00%2B08:00')).status).toBe(200);
  });
});
