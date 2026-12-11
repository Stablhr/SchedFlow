import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {boardRepository} from '../api/repositories/board.repository';

jest.mock('../api/repositories/task.repository', () => ({taskRepository: {listVerifiedBetween: jest.fn(), countSubmitted: jest.fn()}}));
jest.mock('../api/repositories/user.repository', () => ({userRepository: {findById: jest.fn(), listEmployees: jest.fn()}}));
jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findInWorkspace: jest.fn()}}));

const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const boards = jest.mocked(boardRepository);

const CSRF = 'csrf-test-token';
const WS = '507f1f77bcf86cd7994390aa';
const BOSS = '507f1f77bcf86cd799439012';
const EMP = '507f1f77bcf86cd799439013';
const EMP2 = '507f1f77bcf86cd799439014';
const GONE = '507f1f77bcf86cd799439015';
const B1 = '507f1f77bcf86cd7994390b1';
const B2 = '507f1f77bcf86cd7994390b2';
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const get = (qs: string, as = BOSS) =>
  request(app).get(`/api/reports${qs}`).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(as)}`);

const FROM = '2026-12-07T00:00:00.000Z';
const TO = '2026-12-14T00:00:00.000Z';
const Q = `?from=${FROM}&to=${TO}`;
const emp = (id: string, firstName: string, lastName: string, status = 'active') => ({id, firstName, lastName, status});
const vtask = (over: object = {}) =>
  ({id: '507f1f77bcf86cd799439011', boardId: B1, assigneeId: EMP, title: 't', dueDate: null, verifiedAt: new Date('2026-12-08T10:00:00Z'), ...over}) as any;

beforeEach(() => {
  jest.resetAllMocks();
  users.findById.mockImplementation(async (id: string) =>
    id === GONE ? (emp(GONE, 'Gone', 'Dev') as any) : ({id, role: id === BOSS ? 'manager' : 'employee', workspaceId: WS, status: 'active', firstName: 'Ann', lastName: 'Lee'} as any));
  users.listEmployees.mockResolvedValue([]);
  boards.findInWorkspace.mockImplementation(async (id: string) => ({name: id === B1 ? 'Alpha' : 'Old board'}) as any);
  tasks.listVerifiedBetween.mockResolvedValue([]);
  tasks.countSubmitted.mockResolvedValue(0);
});

describe('GET /api/reports', () => {
  it('returns verified tasks, members and pending count', async () => {
    users.listEmployees.mockResolvedValue([emp(EMP, 'Amy', 'Poe')] as any);
    tasks.listVerifiedBetween.mockResolvedValue([vtask({dueDate: new Date('2026-12-09T00:00:00Z')})]);
    tasks.countSubmitted.mockResolvedValue(2);
    const res = await get(Q);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      verified: [{taskId: '507f1f77bcf86cd799439011', title: 't', boardName: 'Alpha', assigneeId: EMP, assigneeName: 'Ann Lee', verifiedAt: '2026-12-08T10:00:00.000Z', dueDate: '2026-12-09'}],
      members: [{id: EMP, name: 'Amy Poe', status: 'active', count: 1}],
      pendingReviews: 2
    });
  });

  it('keeps the repository verifiedAt-ascending order and names archived boards', async () => {
    tasks.listVerifiedBetween.mockResolvedValue([
      vtask({id: 'a', verifiedAt: new Date('2026-12-08T10:00:00Z')}),
      vtask({id: 'b', boardId: B2, verifiedAt: new Date('2026-12-10T10:00:00Z')})
    ]);
    const res = await get(Q);
    expect(res.body.verified.map((v: any) => v.taskId)).toEqual(['a', 'b']);
    expect(res.body.verified[1].boardName).toBe('Old board');
  });

  it('lists every employee (active, deactivated, zeros) plus a departed assignee, alphabetical, never by count', async () => {
    users.listEmployees.mockResolvedValue([emp(EMP2, 'Zed', 'Roe', 'deactivated'), emp(EMP, 'Amy', 'Poe')] as any);
    tasks.listVerifiedBetween.mockResolvedValue([
      vtask({id: '1', assigneeId: EMP2}),
      vtask({id: '2', assigneeId: EMP2}),
      vtask({id: '3', assigneeId: GONE}),
      vtask({id: '4', assigneeId: EMP}),
      vtask({id: '5', assigneeId: EMP}),
      vtask({id: '6', assigneeId: EMP})
    ]);
    const res = await get(Q);
    expect(res.body.members).toEqual([
      {id: EMP, name: 'Amy Poe', status: 'active', count: 3},
      {id: GONE, name: 'Gone Dev', status: 'left', count: 1},
      {id: EMP2, name: 'Zed Roe', status: 'deactivated', count: 2}
    ]);
  });

  it('passes workspace, range and pending filter to the repositories', async () => {
    await get(Q);
    expect(tasks.listVerifiedBetween).toHaveBeenCalledWith(WS, new Date(FROM), new Date(TO));
    expect(tasks.countSubmitted).toHaveBeenCalledWith(WS);
    expect(users.listEmployees).toHaveBeenCalledWith(WS);
  });

  it('403 for an employee', async () => {
    const res = await get(Q, EMP);
    expect(res.status).toBe(403);
    expect(tasks.listVerifiedBetween).not.toHaveBeenCalled();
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
    expect(tasks.listVerifiedBetween).not.toHaveBeenCalled();
  });
});
