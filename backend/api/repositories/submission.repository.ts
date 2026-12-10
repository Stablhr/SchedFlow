import {SubmissionDocument, SubmissionModel} from '../models/Submission.model';

export const submissionRepository = {
  create: (data: Partial<SubmissionDocument>) => SubmissionModel.create(data),

  listByTask: (workspaceId: string, taskId: string) =>
    SubmissionModel.find({workspaceId, taskId}).sort({createdAt: -1}).exec(),

  findInWorkspace: (id: string, workspaceId: string) => SubmissionModel.findOne({_id: id, workspaceId}).exec()
};
