import mongoose, {Schema, Types} from 'mongoose';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'not_started' | 'in_progress' | 'blocked' | 'submitted' | 'verified';

export interface TaskDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  boardId: Types.ObjectId;
  title: string;
  description: string;
  assigneeId: Types.ObjectId;
  createdBy: Types.ObjectId;
  dueDate: Date | null;
  priority: TaskPriority;
  status: TaskStatus;
  checklist: {text: string; done: boolean}[];
  attachmentRequired: boolean;
  blockedReason?: string;
  lastActivityAt: Date;
  submittedAt?: Date;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;
  archivedAt: Date | null;
  createdAt: Date;
}

const TaskSchema = new Schema<TaskDocument>(
  {
    workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true},
    boardId: {type: Schema.Types.ObjectId, ref: 'Board', required: true},
    title: {type: String, required: true, trim: true},
    description: {type: String, default: '', trim: true},
    assigneeId: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    createdBy: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    dueDate: {type: Date, default: null},
    priority: {type: String, enum: ['low', 'medium', 'high'], default: 'medium'},
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'blocked', 'submitted', 'verified'],
      default: 'not_started'
    },
    checklist: {
      type: [{_id: false, text: {type: String, required: true}, done: {type: Boolean, default: false}}],
      default: []
    },
    attachmentRequired: {type: Boolean, default: false},
    blockedReason: String,
    lastActivityAt: {type: Date, default: Date.now},
    submittedAt: Date,
    verifiedAt: Date,
    verifiedBy: {type: Schema.Types.ObjectId, ref: 'User'},
    archivedAt: {type: Date, default: null}
  },
  {timestamps: {createdAt: true, updatedAt: false}}
);
TaskSchema.index({workspaceId: 1, boardId: 1, archivedAt: 1});
TaskSchema.index({workspaceId: 1, assigneeId: 1});

export const TaskModel = mongoose.model<TaskDocument>('Task', TaskSchema, 'tasks');
