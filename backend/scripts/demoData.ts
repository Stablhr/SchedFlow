import {Types} from 'mongoose';
import {fromDateOnly} from '../api/utils/dateOnly';

// Pure data for the demo workspace: no DB access, dates are relative to `now`.
export const DEMO_DOMAIN = 'schedflow.test';
export const DEMO_WORKSPACE_NAME = 'Northwind Studio';
export const DEMO_MANAGER_EMAIL = `demo.manager@${DEMO_DOMAIN}`;

const DAY = 24 * 60 * 60 * 1000;

type Status = 'not_started' | 'in_progress' | 'blocked' | 'submitted' | 'verified';
type Activity = 'created' | 'submitted' | 'verified' | 'sent_back';

interface TaskSpec {
  key: string;
  board: 0 | 1;
  title: string;
  assignee: 'ana' | 'ben' | 'chloe' | 'dev';
  createdBy?: 'ben';
  status: Status;
  priority: 'low' | 'medium' | 'high';
  dueInDays: number | null; // negative = past
  activeDaysAgo: number; // lastActivityAt
  checklist?: [string, boolean][];
  blockedReason?: string;
  submission?: {daysAgo: number; summary: string; review?: {decision: 'verified' | 'sent_back'; note?: string; daysAgo: number}}; // verified tasks derive times from `verified`
  verified?: 'lastWeek1' | 'lastWeek2' | 'thisWeek3' | 'thisWeek26';
}

const TASKS: TaskSpec[] = [
  {key: 't1', board: 0, title: 'Draft homepage copy', assignee: 'ana', status: 'not_started', priority: 'medium', dueInDays: 5, activeDaysAgo: 1, checklist: [['Hero headline', false], ['Feature blurbs', false]]},
  {key: 't2', board: 0, title: 'Build pricing page', assignee: 'ben', status: 'in_progress', priority: 'high', dueInDays: 3, activeDaysAgo: 1, checklist: [['Layout', true], ['Plan cards', true], ['FAQ', false]]},
  {key: 't3', board: 0, title: 'Fix mobile navigation', assignee: 'chloe', status: 'in_progress', priority: 'high', dueInDays: -2, activeDaysAgo: 1, checklist: [['Reproduce on iOS', true], ['Patch menu', false]]},
  {key: 't4', board: 1, title: 'Plan launch email sequence', assignee: 'ana', status: 'not_started', priority: 'medium', dueInDays: 4, activeDaysAgo: 5},
  {key: 't5', board: 1, title: 'Book studio photoshoot', assignee: 'ben', status: 'blocked', priority: 'medium', dueInDays: 6, activeDaysAgo: 2, blockedReason: 'Waiting on the photographer to confirm dates.'},
  {key: 't6', board: 0, title: 'Audit image sizes', assignee: 'chloe', status: 'submitted', priority: 'low', dueInDays: 2, activeDaysAgo: 0, submission: {daysAgo: 0, summary: 'Compressed 24 hero images; page weight down 40%.'}},
  {key: 't7', board: 1, title: 'Write campaign brief', assignee: 'ana', status: 'submitted', priority: 'medium', dueInDays: 1, activeDaysAgo: 1, submission: {daysAgo: 1, summary: 'Brief covers audience, channels and the Q1 timeline.'}},
  {key: 't8', board: 0, title: 'Set up analytics', assignee: 'ben', status: 'verified', priority: 'medium', dueInDays: -6, activeDaysAgo: 8, verified: 'lastWeek1', submission: {daysAgo: 9, summary: 'Analytics installed and goals configured.', review: {decision: 'verified', daysAgo: 8}}},
  {key: 't9', board: 1, title: 'Collect customer quotes', assignee: 'chloe', status: 'verified', priority: 'low', dueInDays: -7, activeDaysAgo: 9, verified: 'lastWeek2', submission: {daysAgo: 10, summary: 'Five approved quotes in the shared folder.', review: {decision: 'verified', daysAgo: 9}}},
  {key: 't10', board: 0, title: 'Design 404 page', assignee: 'ana', status: 'verified', priority: 'low', dueInDays: -1, activeDaysAgo: 1, verified: 'thisWeek3', submission: {daysAgo: 2, summary: 'New 404 page with a search box and helpful links.', review: {decision: 'verified', daysAgo: 1}}},
  {key: 't11', board: 1, title: 'Social media calendar', assignee: 'chloe', status: 'in_progress', priority: 'medium', dueInDays: 3, activeDaysAgo: 1, submission: {daysAgo: 2, summary: 'January calendar drafted.', review: {decision: 'sent_back', note: 'Please add February and the posting times.', daysAgo: 1}}},
  {key: 't12', board: 0, title: 'Update footer links', assignee: 'ben', createdBy: 'ben', status: 'in_progress', priority: 'low', dueInDays: null, activeDaysAgo: 1},
  {key: 't13', board: 1, title: 'Prepare partner outreach list', assignee: 'dev', status: 'in_progress', priority: 'medium', dueInDays: 7, activeDaysAgo: 2},
  {key: 't14', board: 0, title: 'Proofread service pages', assignee: 'ben', status: 'verified', priority: 'low', dueInDays: -2, activeDaysAgo: 2, verified: 'thisWeek26', submission: {daysAgo: 3, summary: 'Fixed 12 typos across the service pages.', review: {decision: 'verified', daysAgo: 2}}}
];

const PEOPLE = [
  {key: 'manager', role: 'manager', firstName: 'Maya', lastName: 'Santos', status: 'active'},
  {key: 'ana', role: 'employee', firstName: 'Ana', lastName: 'Reyes', status: 'active'},
  {key: 'ben', role: 'employee', firstName: 'Ben', lastName: 'Cruz', status: 'active'},
  {key: 'chloe', role: 'employee', firstName: 'Chloe', lastName: 'Tan', status: 'active'},
  {key: 'dev', role: 'employee', firstName: 'Dev', lastName: 'Patel', status: 'deactivated'}
] as const;

const BOARDS = [
  {name: 'Website relaunch', description: 'Refresh the public site before launch.'},
  {name: 'Q1 campaign', description: 'Plan and run the Q1 marketing campaign.'}
];

export function buildDemoData(now: Date) {
  const at = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY);
  // Calendar weeks (Mon-Sun, local) so "last week" and "this week" hold whatever day this runs.
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const lastWeek = (dayOffset: number) => {
    const x = new Date(monday);
    x.setDate(x.getDate() - 7 + dayOffset);
    x.setHours(10);
    return x;
  };
  const thisWeek = (hoursAgo: number) => new Date(Math.max(monday.getTime() + 60_000, now.getTime() - hoursAgo * 3600_000));
  const verifiedTimes = {lastWeek1: lastWeek(1), lastWeek2: lastWeek(2), thisWeek3: thisWeek(3), thisWeek26: thisWeek(26)};
  const dueOn = (n: number) => fromDateOnly(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + n)).toISOString().slice(0, 10));
  const workspaceId = new Types.ObjectId();
  const ids = new Map<string, Types.ObjectId>(PEOPLE.map((p) => [p.key, new Types.ObjectId()]));
  const managerId = ids.get('manager')!;

  const users = PEOPLE.map((p) => ({
    _id: ids.get(p.key)!,
    firstName: p.firstName,
    lastName: p.lastName,
    email: `demo.${p.key}@${DEMO_DOMAIN}`,
    role: p.role,
    status: p.status,
    isVerified: true,
    workspaceId
  }));
  const workspace = {_id: workspaceId, name: DEMO_WORKSPACE_NAME, ownerId: managerId};
  const boards = BOARDS.map((b) => ({_id: new Types.ObjectId(), workspaceId, ...b, archivedAt: null}));

  const tasks: {
    _id: Types.ObjectId; workspaceId: Types.ObjectId; boardId: Types.ObjectId; title: string; description: string;
    assigneeId: Types.ObjectId; createdBy: Types.ObjectId; dueDate: Date | null; priority: string; status: Status;
    checklist: {text: string; done: boolean}[]; attachmentRequired: boolean; blockedReason?: string;
    lastActivityAt: Date; submittedAt?: Date; verifiedAt?: Date; verifiedBy?: Types.ObjectId; archivedAt: null; createdAt: Date;
  }[] = [];
  const submissions: {
    workspaceId: Types.ObjectId; taskId: Types.ObjectId; employeeId: Types.ObjectId; summary: string; attachments: never[];
    review?: {decision: 'verified' | 'sent_back'; note?: string; reviewedBy: Types.ObjectId; reviewedAt: Date}; createdAt: Date;
  }[] = [];
  const events: {workspaceId: Types.ObjectId; taskId: Types.ObjectId; actorId: Types.ObjectId; type: Activity; at: Date; meta?: {note: string}}[] = [];

  for (const s of TASKS) {
    const _id = new Types.ObjectId();
    const assigneeId = ids.get(s.assignee)!;
    const creatorId = s.createdBy ? ids.get(s.createdBy)! : managerId;
    const createdAgo = Math.max(s.activeDaysAgo, s.submission?.daysAgo ?? 0, 12) + 1;
    const vAt = s.verified ? verifiedTimes[s.verified] : undefined;
    const ev = (actorId: Types.ObjectId, type: Activity, when: Date, note?: string) =>
      events.push({workspaceId, taskId: _id, actorId, type, at: when, ...(note && {meta: {note}})});
    const submittedAt = s.submission && (vAt ? new Date(vAt.getTime() - 3 * 3600_000) : at(s.submission.daysAgo));

    tasks.push({
      _id, workspaceId, boardId: boards[s.board]._id, title: s.title, description: '',
      assigneeId, createdBy: creatorId,
      dueDate: s.dueInDays === null ? null : dueOn(s.dueInDays),
      priority: s.priority, status: s.status,
      checklist: (s.checklist ?? []).map(([text, done]) => ({text, done})),
      attachmentRequired: false,
      ...(s.blockedReason && {blockedReason: s.blockedReason}),
      lastActivityAt: vAt ?? at(s.activeDaysAgo),
      ...(submittedAt && {submittedAt}),
      ...(vAt && {verifiedAt: vAt, verifiedBy: managerId}),
      archivedAt: null, createdAt: at(createdAgo)
    });
    ev(creatorId, 'created', at(createdAgo));

    if (s.submission) {
      const {summary, review} = s.submission;
      const reviewedAt = vAt ?? (review && at(review.daysAgo));
      submissions.push({
        workspaceId, taskId: _id, employeeId: assigneeId, summary, attachments: [], createdAt: submittedAt!,
        ...(review && {review: {decision: review.decision, ...(review.note && {note: review.note}), reviewedBy: managerId, reviewedAt: reviewedAt!}})
      });
      ev(assigneeId, 'submitted', submittedAt!);
      if (review) ev(managerId, review.decision, reviewedAt!, review.note);
    }
  }
  return {workspace, users, boards, tasks, submissions, events};
}
