import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import {env} from '../api/config/env';
import {boardRepository} from '../api/repositories/board.repository';
import {taskRepository} from '../api/repositories/task.repository';
import {userRepository} from '../api/repositories/user.repository';
import {activityRepository} from '../api/repositories/activity.repository';
import {submissionRepository} from '../api/repositories/submission.repository';
import {fileStorage} from '../api/services/fileStorage';

jest.mock('../api/repositories/board.repository', () => ({boardRepository: {findInWorkspace: jest.fn()}}));
jest.mock('../api/repositories/task.repository', () => ({taskRepository: {findInWorkspace: jest.fn(), claimSubmit: jest.fn(), unclaimSubmit: jest.fn()}}));
jest.mock('../api/repositories/user.repository', () => ({userRepository: {findById: jest.fn()}}));
jest.mock('../api/repositories/activity.repository', () => ({activityRepository: {create: jest.fn(), listByTask: jest.fn()}}));
jest.mock('../api/repositories/submission.repository', () => ({
  submissionRepository: {create: jest.fn(), listByTask: jest.fn(), findInWorkspace: jest.fn()}
}));
jest.mock('../api/services/fileStorage');

const boards = jest.mocked(boardRepository);
const tasks = jest.mocked(taskRepository);
const users = jest.mocked(userRepository);
const activity = jest.mocked(activityRepository);
const subs = jest.mocked(submissionRepository);
const files = jest.mocked(fileStorage);

const CSRF = 'csrf-test-token';
const WS = '507f1f77bcf86cd7994390aa';
const ID = '507f1f77bcf86cd799439011';
const ME = '507f1f77bcf86cd799439012';
const OTHER = '507f1f77bcf86cd799439013';
const SUB = '507f1f77bcf86cd799439014';
const FOLDER = `schedflow/${WS}/${ID}`;
const token = (userId: string) => jwt.sign({userId, type: 'user'}, env.JWT_SECRET);
const call = (method: 'get' | 'post', path: string, as = ME) =>
  request(app)[method](path).set('Cookie', `dc_csrf_token=${CSRF}`).set('x-csrf-token', CSRF).set('Authorization', `Bearer ${token(as)}`);

const role = (r: 'manager' | 'employee') =>
  users.findById.mockImplementation(async (id: string) => ({id, role: r, workspaceId: WS, status: 'active', firstName: 'Em', lastName: 'Ploy'}) as any);
const taskDoc = (over: object = {}) =>
  ({
    id: ID,
    boardId: ID,
    assigneeId: ME,
    createdBy: OTHER,
    title: 't',
    description: '',
    priority: 'low',
    status: 'in_progress',
    dueDate: null,
    checklist: [],
    attachmentRequired: false,
    lastActivityAt: new Date(),
    archivedAt: null,
    ...over
  }) as any;

beforeEach(() => {
  jest.resetAllMocks();
  role('employee');
  files.isConfigured.mockReturnValue(true);
  boards.findInWorkspace.mockResolvedValue({id: ID, name: 'Web'} as any);
  activity.listByTask.mockResolvedValue([]);
  subs.listByTask.mockResolvedValue([]);
  subs.create.mockImplementation(async (d: any) => ({id: SUB, createdAt: new Date(), ...d}) as any);
  tasks.claimSubmit.mockImplementation(async () => taskDoc({status: 'submitted', submittedAt: new Date()}));
  tasks.unclaimSubmit.mockResolvedValue({} as any);
});

describe('POST /api/my/tasks/:id/uploads', () => {
  const sign = () => call('post', `/api/my/tasks/${ID}/uploads`).send({});

  it('signs an upload for my in_progress task into schedflow/<ws>/<task>', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    files.signUpload.mockImplementation((folder: string) => ({cloudName: 'c', apiKey: 'k', timestamp: 1, signature: 's', folder, type: 'authenticated'}));
    const res = await sign();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({cloudName: 'c', apiKey: 'k', timestamp: 1, signature: 's', folder: FOLDER, type: 'authenticated'});
    expect(files.signUpload).toHaveBeenCalledWith(FOLDER);
  });
  it('409 when not_started', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'not_started'}));
    const res = await sign();
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INVALID_TRANSITION');
  });
  it('503 when not configured', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    files.isConfigured.mockReturnValue(false);
    const res = await sign();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('UPLOADS_NOT_CONFIGURED');
  });
  it("404 for a teammate's task", async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({assigneeId: OTHER}));
    expect((await sign()).status).toBe(404);
    expect(files.signUpload).not.toHaveBeenCalled();
  });
});

describe('POST /api/my/tasks/:id/submissions', () => {
  const submit = (b: object) => call('post', `/api/my/tasks/${ID}/submissions`).send(b);
  const att = (n = 1) => Array.from({length: n}, (_, i) => ({publicId: `f${i}.pdf`, resourceType: 'image', name: `File ${i}.pdf`}));
  const found = (over: object = {}) => files.inspect.mockResolvedValue({bytes: 1000, format: 'pdf', folder: FOLDER, ...over});
  const expectNothingSaved = () => {
    expect(subs.create).not.toHaveBeenCalled();
    expect(tasks.claimSubmit).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
  };

  it('summary-only submission moves the task to submitted and writes a submitted event', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    files.isConfigured.mockReturnValue(false); // summary-only works without Cloudinary
    const res = await submit({summary: '  Done it  '});
    expect(res.status).toBe(201);
    expect(res.body.task.status).toBe('submitted');
    expect(tasks.claimSubmit).toHaveBeenCalledWith(ID, WS, ME);
    expect(subs.create).toHaveBeenCalledWith(expect.objectContaining({summary: 'Done it', attachments: []}));
    expect(activity.create).toHaveBeenCalledWith(expect.objectContaining({type: 'submitted', meta: {submissionId: SUB, files: 0}}));
  });
  it('stores size and format from Cloudinary, name from the client', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    found({bytes: 2048, format: 'png'});
    const res = await submit({summary: 's', attachments: [{publicId: 'abc', resourceType: 'image', name: ' shot.png '}]});
    expect(res.status).toBe(201);
    expect(files.inspect).toHaveBeenCalledWith('abc', 'image');
    expect(subs.create).toHaveBeenCalledWith(
      expect.objectContaining({attachments: [{publicId: 'abc', resourceType: 'image', format: 'png', name: 'shot.png', size: 2048}]})
    );
  });
  it('attachmentRequired with no attachments -> 400 ATTACHMENT_REQUIRED, task unchanged', async () => {
    const task = taskDoc({attachmentRequired: true});
    tasks.findInWorkspace.mockResolvedValue(task);
    const res = await submit({summary: 's'});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ATTACHMENT_REQUIRED');
    expect(task.status).toBe('in_progress');
    expectNothingSaved();
  });
  it('attachments when not configured -> 503', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    files.isConfigured.mockReturnValue(false);
    const res = await submit({summary: 's', attachments: att()});
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('UPLOADS_NOT_CONFIGURED');
    expectNothingSaved();
  });
  it("attachment from another task's folder -> 400 INVALID_ATTACHMENT, nothing saved or removed", async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    found({folder: `schedflow/${WS}/${OTHER}`});
    const res = await submit({summary: 's', attachments: att()});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ATTACHMENT');
    expect(res.body.message).toContain('File 0.pdf');
    expect(files.remove).not.toHaveBeenCalled();
    expectNothingSaved();
  });
  it('inspect returns null -> 400', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    files.inspect.mockResolvedValue(null);
    expect((await submit({summary: 's', attachments: att()})).body.code).toBe('INVALID_ATTACHMENT');
    expectNothingSaved();
  });
  it.each([
    ['bytes 10485761', {bytes: 10485761}],
    ['format exe', {format: 'exe'}]
  ])('%s -> 400 and the file is removed', async (_n, over) => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    found(over);
    const res = await submit({summary: 's', attachments: att()});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ATTACHMENT');
    expect(files.remove).toHaveBeenCalledWith('f0.pdf', 'image');
    expectNothingSaved();
  });
  it('exactly 10 MB is accepted', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    found({bytes: 10485760});
    expect((await submit({summary: 's', attachments: att()})).status).toBe(201);
  });
  it.each([
    ['6 attachments', {summary: 's', attachments: att(6)}],
    ['empty summary', {summary: ''}],
    ['whitespace summary', {summary: '   '}],
    ['2001-char summary', {summary: 'x'.repeat(2001)}],
    ['201-char name', {summary: 's', attachments: [{publicId: 'a', resourceType: 'image', name: 'x'.repeat(201)}]}],
    ['bad resourceType', {summary: 's', attachments: [{publicId: 'a', resourceType: 'video', name: 'a'}]}]
  ])('%s -> 400 VALIDATION_ERROR', async (_n, body) => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    const res = await submit(body);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expectNothingSaved();
  });
  it.each(['submitted', 'not_started', 'blocked'])('409 when the task is %s (double click)', async (status) => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status}));
    const res = await submit({summary: 's'});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INVALID_TRANSITION');
    expectNothingSaved();
  });
  it("404 for a teammate's task", async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({assigneeId: OTHER}));
    expect((await submit({summary: 's'})).status).toBe(404);
  });
  it('losing a concurrent double submit -> 409, no submission or event', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    tasks.claimSubmit.mockResolvedValue(null);
    const res = await submit({summary: 's'});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INVALID_TRANSITION');
    expect(subs.create).not.toHaveBeenCalled();
    expect(activity.create).not.toHaveBeenCalled();
  });
  it('a failed submission save reverts the claim so the employee can retry', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc());
    subs.create.mockRejectedValue(new Error('db down'));
    const res = await submit({summary: 's'});
    expect(res.status).toBe(500);
    expect(tasks.unclaimSubmit).toHaveBeenCalledWith(ID);
    expect(activity.create).not.toHaveBeenCalled();
  });
});

describe('GET /api/submissions/:id/attachments/:index/url', () => {
  const link = (index = '0', as = ME) => call('get', `/api/submissions/${SUB}/attachments/${index}/url`, as);
  const sub = {id: SUB, taskId: ID, attachments: [{publicId: 'f0', resourceType: 'raw', format: 'docx', name: 'a.docx', size: 1}]};
  beforeEach(() => {
    subs.findInWorkspace.mockResolvedValue(sub as any);
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'submitted'}));
    files.signedUrl.mockReturnValue('https://signed');
  });

  it('as the assignee -> {url}', async () => {
    const res = await link();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({url: 'https://signed'});
    expect(files.signedUrl).toHaveBeenCalledWith({publicId: 'f0', resourceType: 'raw', format: 'docx'});
    expect(subs.findInWorkspace).toHaveBeenCalledWith(SUB, WS);
  });
  it('as the manager -> {url}', async () => {
    role('manager');
    expect((await link('0', OTHER)).body).toEqual({url: 'https://signed'});
  });
  it('as another employee -> 404', async () => {
    expect((await link('0', OTHER)).status).toBe(404);
    expect(files.signedUrl).not.toHaveBeenCalled();
  });
  it.each(['1', 'x', '-1'])('index %s -> 404', async (index) => {
    expect((await link(index)).status).toBe(404);
  });
  it('unknown or foreign submission -> 404', async () => {
    subs.findInWorkspace.mockResolvedValue(null);
    expect((await link()).status).toBe(404);
  });
  it('503 when not configured', async () => {
    files.isConfigured.mockReturnValue(false);
    const res = await link();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('UPLOADS_NOT_CONFIGURED');
  });
});

describe('task detail submissions', () => {
  const rows = [
    {id: 's2', summary: 'second', createdAt: new Date('2026-12-10T02:00:00Z'), attachments: [{publicId: 'p', resourceType: 'image', format: 'png', name: 'a.png', size: 5}]},
    {id: 's1', summary: 'first', createdAt: new Date('2026-12-10T01:00:00Z'), attachments: []}
  ];
  const expected = [
    {id: 's2', summary: 'second', createdAt: '2026-12-10T02:00:00.000Z', attachments: [{name: 'a.png', size: 5, format: 'png'}], review: null},
    {id: 's1', summary: 'first', createdAt: '2026-12-10T01:00:00.000Z', attachments: [], review: null}
  ];

  it('employee detail lists submissions newest first without publicId', async () => {
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'submitted'}));
    subs.listByTask.mockResolvedValue(rows as any);
    const res = await call('get', `/api/my/tasks/${ID}`);
    expect(res.status).toBe(200);
    expect(res.body.submissions).toEqual(expected);
    expect(subs.listByTask).toHaveBeenCalledWith(WS, ID);
  });
  it('manager detail lists them too', async () => {
    role('manager');
    tasks.findInWorkspace.mockResolvedValue(taskDoc({status: 'submitted'}));
    subs.listByTask.mockResolvedValue(rows as any);
    expect((await call('get', `/api/tasks/${ID}`, OTHER)).body.submissions).toEqual(expected);
  });
});
