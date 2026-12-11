import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {activityRepository} from '../api/repositories/activity.repository';
import {submissionRepository} from '../api/repositories/submission.repository';

jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findInWorkspace: jest.fn(), listActive: jest.fn()}}));
jest.mock('../api/repositories/task.repository', () => ({
  taskRepository: {findInWorkspace: jest.fn(), claimReview: jest.fn(), unclaimReview: jest.fn(), listSubmitted: jest.fn(), claimSubmit: jest.fn()}
}));
jest.mock('../api/repositories/user.repository', () => ({userRepository: {findById: jest.fn()}}));
jest.mock('../api/repositories/activity.repository', () => ({activityRepository: {create: jest.fn(), listByTask: jest.fn()}}));
jest.mock('../api/repositories/submission.repository', () => ({
  submissionRepository: {create: jest.fn(), listByTask: jest.fn(), findLatestByTask: jest.fn(), setReview: jest.fn(), latestForTasks: jest.fn()}
}));

const boards = jest.mocked(boardRepository);
const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const activity = jest.mocked(activityRepository);
const subs = jest.mocked(submissionRepository);

const CSRF = 'csrf-test-token';
const WS = '507f1f77bcf86cd7994390aa';
const ID = '507f1f77bcf86cd799439011';
const BOSS = '507f1f77bcf86cd799439012';
const EMP = '507f1f77bcf86cd799439013';
const SUB = '507f1f77bcf86cd799439014';
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const call = (method: 'get' | 'post', path: string, as = BOSS) =>
  request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(as)}`);

const asRole = (r: 'manager' | 'employee') =>
  users.findById.mockImplementation(async (id: string) => ({id, role: r, workspaceId: WS, status: 'active', firstName: 'Ann', lastName: 'Lee'}) as any);
const taskDoc = (over: object = {}) =>
  ({
    id: ID, boardId: ID, assigneeId: EMP, createdBy: BOSS, title: 't', description: '', priority: 'low', status: 'submitted',
    dueDate: null, checklist: [], attachmentRequired: false, lastActivityAt: new Date(), archivedAt: null, ...over
  }) as any;

beforeEach(() => {
  jest.resetAllMocks();
  asRole('manager');
  boards.findInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
  boards.listActive.mockResolvedValue([{id: ID, name: 'Web'}] as any);
  activity.listByTask.mockResolvedValue([]);
  subs.listByTask.mockResolvedValue([]);
  tasks.findInWorkspace.mockResolvedValue(taskDoc());
  tasks.claimReview.mockImplementation(async (_i, _w, d) => taskDoc({status: d === 'verified' ? 'verified' : 'in_progress'}));
  subs.findLatestByTask.mockResolvedValue({id: SUB} as any);
});

describe('POST /api/tasks/:id/review', () => {
  const review = (b: object, id = ID) => call('post', `/api/tasks/${id}/review`).send(b);
  const nothingWritten = () => {
    expect(subs.setReview).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
  };

  it('verifies: atomic claim, review on latest submission, verified event', async () => {
    const res = await review({decision: 'verified'});
    expect(res.status).toBe(200);
    expect(res.body.task.status).toBe('verified');
    expect(tasks.claimReview).toHaveBeenCalledWith(ID, WS, 'verified', BOSS, expect.any(Date));
    expect(subs.setReview).toHaveBeenCalledWith(SUB, expect.objectContaining({decision: 'verified', reviewedBy: BOSS}));
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'verified', taskId: ID}));
  });
  it('sends back with a trimmed note', async () => {
    const res = await review({decision: 'sent_back', note: '  Add the totals  '});
    expect(res.status).toBe(200);
    expect(res.body.task.status).toBe('in_progress');
    expect(subs.setReview).toHaveBeenCalledWith(SUB, expect.objectContaining({decision: 'sent_back', note: 'Add the totals'}));
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'sent_back', meta: {note: 'Add the totals'}}));
  });
  it.each([[{decision: 'sent_back'}], [{decision: 'sent_back', note: '   '}], [{decision: 'verified', extra: 1}], [{decision: 'done'}]])('400 for %j', async (body) => {
    const res = await review(body);
    expect(res.status).toBe(400);
    expect(tasks.claimReview).not.toHaveBeenCalled();
  });
  it('409 when not submitted (lost race), nothing written', async () => {
    tasks.claimReview.mockResolvedValue(null);
    const res = await review({decision: 'verified'});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INVALID_TRANSITION');
    nothingWritten();
  });
  it('compensates when the review cannot be saved', async () => {
    subs.setReview.mockRejectedValue(new Error('db down'));
    tasks.unclaimReview.mockResolvedValue({} as any);
    const res = await review({decision: 'sent_back', note: 'redo'});
    expect(res.status).toBe(500);
    expect(tasks.unclaimReview).toHaveBeenCalledWith(ID, WS, 'in_progress');
  });
  it('looks up the latest submission before claiming', async () => {
    await review({decision: 'verified'});
    expect(subs.findLatestByTask.mock.invocationCallOrder[0]).toBeLessThan(tasks.claimReview.mock.invocationCallOrder[0]);
  });
  it('still changes status when no submission exists', async () => {
    subs.findLatestByTask.mockResolvedValue(null);
    expect((await review({decision: 'verified'})).status).toBe(200);
    expect(subs.setReview).not.toHaveBeenCalled();
  });
  it('403 for an employee', async () => {
    asRole('employee');
    expect((await review({decision: 'verified'})).status).toBe(403);
    expect(tasks.claimReview).not.toHaveBeenCalled();
  });
  it('404 for a malformed id, another workspace or an archived task', async () => {
    expect((await review({decision: 'verified'}, 'nope')).status).toBe(404);
    tasks.findInWorkspace.mockResolvedValue(null);
    expect((await review({decision: 'verified'})).status).toBe(404);
    tasks.findInWorkspace.mockResolvedValue(taskDoc({archivedAt: new Date()}));
    expect((await review({decision: 'verified'})).status).toBe(404);
    expect(tasks.claimReview).not.toHaveBeenCalled();
  });
  it('employee cannot verify through the status route', async () => {
    asRole('employee');
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'in_progress'}));
    const res = await call('post', `/api/my/tasks/${ID}/status`, EMP).send({status: 'verified'});
    expect(res.status).toBe(400);
  });
});

describe('GET /api/reviews', () => {
  it('lists the latest submission per submitted task, newest first', async () => {
    const A = '507f1f77bcf86cd7994390a1';
    tasks.listSubmitted.mockResolvedValue([taskDoc({id: ID, title: 'old'}), taskDoc({id: A, title: 'new', dueDate: new Date('2026-12-20T00:00:00Z')})]);
    subs.latestForTasks.mockResolvedValue(
      new Map([
        [ID, {id: 's1', createdAt: new Date('2026-12-01'), summary: 'a', attachments: []}],
        [A, {id: 's2', createdAt: new Date('2026-12-05'), summary: 'b', attachments: [{name: 'x.pdf'}, {name: 'y.png'}]}]
      ]) as any
    );
    const res = await call('get', '/api/reviews');
    expect(res.status).toBe(200);
    expect(res.body.reviews.map((r: any) => r.title)).toEqual(['new', 'old']);
    expect(res.body.reviews[0]).toMatchObject({taskId: A, boardName: 'Web', assigneeName: 'Ann Lee', dueDate: '2026-12-20', submissionId: 's2', summary: 'b', attachmentNames: ['x.pdf', 'y.png'], attachmentCount: 2});
    expect(tasks.listSubmitted).toHaveBeenCalledWith(WS);
  });
  it('403 for an employee', async () => {
    asRole('employee');
    expect((await call('get', '/api/reviews')).status).toBe(403);
  });
});

describe('task detail', () => {
  it('includes blockedReason and per-submission review (null when unreviewed)', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'blocked', blockedReason: 'waiting'}));
    subs.listByTask.mockResolvedValue([
      {id: 's2', summary: 'b', createdAt: new Date(), attachments: []},
      {id: 's1', summary: 'a', createdAt: new Date(), attachments: [], review: {decision: 'sent_back', note: 'redo', reviewedBy: BOSS, reviewedAt: new Date()}}
    ] as any);
    const res = await call('get', `/api/tasks/${ID}`);
    expect(res.body.task.blockedReason).toBe('waiting');
    expect(res.body.submissions[0].review).toBeNull();
    expect(res.body.submissions[1].review).toMatchObject({decision: 'sent_back', note: 'redo', reviewerName: 'Ann Lee'});
  });
});
