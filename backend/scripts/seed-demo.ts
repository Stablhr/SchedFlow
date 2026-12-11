import bcrypt from 'bcrypt';
import {connectDb} from '../api/config/db';
import mongoose from 'mongoose';
import {UserModel} from '../api/models/User.model';
import {WorkspaceModel} from '../api/models/Workspace.model';
import {BoardModel} from '../api/models/Board.model';
import {TaskModel} from '../api/models/Task.model';
import {SubmissionModel} from '../api/models/Submission.model';
import {ActivityEventModel} from '../api/models/ActivityEvent.model';
import {joinService} from '../api/services/join.service';
import {InviteModel} from '../api/models/Invite.model';
import {RefreshSessionModel} from '../api/models/RefreshSession.model';
import {buildDemoData, DEMO_DOMAIN, DEMO_MANAGER_EMAIL, DEMO_WORKSPACE_NAME} from './demoData';

const demoEmails = ['manager', 'ana', 'ben', 'chloe', 'dev'].map((k) => `demo.${k}@${DEMO_DOMAIN}`);

async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) {
    console.error('DEMO_PASSWORD must be set to at least 8 characters.');
    process.exit(1);
  }
  const reset = process.argv.includes('--reset');
  await connectDb();

  const manager = await UserModel.findOne({email: DEMO_MANAGER_EMAIL}).lean();
  if (manager && !reset) {
    console.log('Demo data already exists. Run with --reset to recreate it.');
    return;
  }
  if (reset) {
    // Scope: the demo users, the workspaces they own or belong to (matched by id or name+owner), and docs carrying those workspace ids.
    const users = await UserModel.find({email: {$in: demoEmails}}, {_id: 1, workspaceId: 1}).lean();
    const userIds = users.map((u) => u._id);
    const workspaces = await WorkspaceModel.find(
      {$or: [{_id: {$in: users.map((u) => u.workspaceId).filter(Boolean)}}, {name: DEMO_WORKSPACE_NAME, ownerId: {$in: userIds}}]},
      {_id: 1}
    ).lean();
    const wsIds = workspaces.map((w) => w._id);
    const others = await UserModel.countDocuments({
      email: {$nin: demoEmails},
      $or: [{workspaceId: {$in: wsIds}}, {'joinRequest.workspaceId': {$in: wsIds}}]
    });
    if (others > 0) {
      console.error(`Aborted: ${others} non-demo user(s) belong to or requested the demo workspace. Nothing was deleted; remove or move them first.`);
      process.exitCode = 1;
      return;
    }
    for (const m of [TaskModel, BoardModel, SubmissionModel, ActivityEventModel, InviteModel]) {
      await (m as typeof TaskModel).deleteMany({workspaceId: {$in: wsIds}});
    }
    await RefreshSessionModel.deleteMany({userId: {$in: userIds.map(String)}});
    await WorkspaceModel.deleteMany({_id: {$in: wsIds}});
    await UserModel.deleteMany({email: {$in: demoEmails}});
  }

  const data = buildDemoData(new Date());
  const passwordHash = await bcrypt.hash(password, 10);
  await UserModel.insertMany(data.users.map((u) => ({...u, passwordHash})));
  await joinService.createWorkspaceWithCode(data.workspace);
  await BoardModel.insertMany(data.boards);
  await TaskModel.insertMany(data.tasks);
  await SubmissionModel.insertMany(data.submissions);
  await ActivityEventModel.insertMany(data.events);

  console.log(`Demo workspace created: ${data.workspace.name}`);
  console.log(`  ${data.users.length} users, ${data.boards.length} boards, ${data.tasks.length} tasks, ${data.submissions.length} submissions, ${data.events.length} activity events`);
  console.log(`  Sign in with: ${data.users.map((u) => u.email).join(', ')}`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
