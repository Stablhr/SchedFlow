import {ActivityEventDocument, ActivityEventModel} from '../models/ActivityEvent.model';

export const activityRepository = {
  create: (data: Partial<ActivityEventDocument>) => ActivityEventModel.create(data),

  listByTask: (workspaceId: string, taskId: string) =>
    ActivityEventModel.find({workspaceId, taskId}).sort({at: -1}).exec()
};
