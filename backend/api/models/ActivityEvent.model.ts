import mongoose, {Schema, Types} from 'mongoose';

export type ActivityType =
  | 'created'
  | 'status_changed'
  | 'checklist_updated'
  | 'submitted'
  | 'verified'
  | 'sent_back'
  | 'reassigned'
  | 'edited'
  | 'archived';

export interface ActivityEventDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  taskId: Types.ObjectId;
  actorId: Types.ObjectId;
  type: ActivityType;
  at: Date;
  meta?: Record<string, unknown>;
}

const ActivityEventSchema = new Schema<ActivityEventDocument>({
  workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true},
  taskId: {type: Schema.Types.ObjectId, ref: 'Task', required: true},
  actorId: {type: Schema.Types.ObjectId, ref: 'User', required: true},
  type: {
    type: String,
    enum: ['created', 'status_changed', 'checklist_updated', 'submitted', 'verified', 'sent_back', 'reassigned', 'edited', 'archived'],
    required: true
  },
  at: {type: Date, default: Date.now},
  meta: {type: Schema.Types.Mixed}
});
ActivityEventSchema.index({taskId: 1, at: -1});

export const ActivityEventModel = mongoose.model<ActivityEventDocument>('ActivityEvent', ActivityEventSchema, 'activity_events');
