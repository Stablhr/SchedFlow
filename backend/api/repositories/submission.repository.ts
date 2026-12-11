import {SubmissionDocument, SubmissionReview, SubmissionModel} from '../models/Submission.model';

export const submissionRepository = {
  create: (data: Partial<SubmissionDocument>) => SubmissionModel.create(data),

  listByTask: (workspaceId: string, taskId: string) =>
    SubmissionModel.find({workspaceId, taskId}).sort({createdAt: -1}).exec(),

  findLatestByTask: (workspaceId: string, taskId: string) =>
    SubmissionModel.findOne({workspaceId, taskId}).sort({createdAt: -1}).exec(),

  setReview: (id: string, review: SubmissionReview) => SubmissionModel.updateOne({_id: id}, {$set: {review}}).exec(),

  // Map<taskId, newest submission>. Bounded by the caller's task list (max 100 ids).
  async latestForTasks(workspaceId: string, taskIds: string[]) {
    const all = await SubmissionModel.find({workspaceId, taskId: {$in: taskIds}}).sort({createdAt: -1}).exec();
    const latest = new Map<string, SubmissionDocument>();
    for (const s of all) if (!latest.has(String(s.taskId))) latest.set(String(s.taskId), s);
    return latest;
  },

  findInWorkspace: (id: string, workspaceId: string) => SubmissionModel.findOne({_id: id, workspaceId}).exec()
};
