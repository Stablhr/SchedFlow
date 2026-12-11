import {buildDemoData} from '../scripts/demoData';

const DAY = 24 * 60 * 60 * 1000;
// Local-time `now` values: Monday just after midnight, midweek, Sunday night.
const nows = [new Date(2026, 11, 14, 0, 30), new Date(2026, 11, 16, 12, 0), new Date(2026, 11, 13, 23, 0)];

describe.each(nows)('buildDemoData at %s', (now) => {
  const d = buildDemoData(now);
  const emp = new Set(d.users.filter((u) => u.role === 'employee').map((u) => String(u._id)));
  it('builds the expected cast', () => {
    expect(d.workspace.name).toBe('Northwind Studio');
    expect(d.users).toHaveLength(5);
    expect(d.users.filter((u) => u.role === 'manager')).toHaveLength(1);
    expect(d.users.filter((u) => u.role === 'employee')).toHaveLength(4);
    expect(d.users.filter((u) => u.status === 'deactivated').map((u) => u.firstName)).toEqual(['Dev']);
    expect(d.users.every((u) => u.isVerified && /@schedflow\.test$/.test(u.email))).toBe(true);
    expect(new Set(d.users.map((u) => u.email)).size).toBe(5);
    expect(d.users.every((u) => String(u.workspaceId) === String(d.workspace._id))).toBe(true);
    expect(d.boards.map((b) => b.name)).toEqual(['Website relaunch', 'Q1 campaign']);
    expect(d.tasks).toHaveLength(14);
  });

  it('covers every status and flag case', () => {
    const t = d.tasks;
    for (const s of ['not_started', 'in_progress', 'blocked', 'submitted', 'verified']) {
      expect(t.some((x) => x.status === s)).toBe(true);
    }
    expect(t.find((x) => x.status === 'blocked')!.blockedReason).toBeTruthy();
    const open = (x: (typeof t)[0]) => x.status !== 'submitted' && x.status !== 'verified';
    expect(t.filter((x) => open(x) && x.dueDate && x.dueDate < now)).toHaveLength(1);
    const stalled = t.filter((x) => ['in_progress', 'not_started'].includes(x.status) && now.getTime() - x.lastActivityAt.getTime() > 3 * DAY);
    expect(stalled).toHaveLength(1);
    expect(t.some((x) => String(x.createdBy) !== String(d.users[0]._id) && emp.has(String(x.createdBy)))).toBe(true);
    const dev = d.users.find((u) => u.firstName === 'Dev')!;
    expect(t.some((x) => String(x.assigneeId) === String(dev._id) && x.status !== 'verified')).toBe(true);
    const sentBack = d.submissions.filter((s) => s.review?.decision === 'sent_back');
    expect(sentBack).toHaveLength(1);
    expect(sentBack[0].review!.note).toBeTruthy();
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const prev = new Date(monday);
    prev.setDate(prev.getDate() - 7);
    const v = t.filter((x) => x.verifiedAt).map((x) => x.verifiedAt!);
    expect(v.filter((x) => x >= prev && x < monday)).toHaveLength(2);
    expect(v.filter((x) => x >= monday && x <= now)).toHaveLength(2);
    expect(d.events.find((e) => e.type === 'sent_back')!.meta).toEqual({note: expect.any(String)});
    expect(t.every((x) => !x.dueDate || x.dueDate.getTime() % DAY === 0)).toBe(true);
  });

  it('keeps references consistent and dates relative to now', () => {
    expect(d.tasks.every((x) => emp.has(String(x.assigneeId)))).toBe(true);
    const taskIds = new Set(d.tasks.map((x) => String(x._id)));
    expect(d.submissions.every((s) => taskIds.has(String(s.taskId)))).toBe(true);
    expect(d.events.every((e) => taskIds.has(String(e.taskId)) && e.at <= now)).toBe(true);
    expect(d.tasks.filter((x) => x.status === 'submitted').every((x) => d.submissions.some((s) => String(s.taskId) === String(x._id)))).toBe(true);
  });
});
