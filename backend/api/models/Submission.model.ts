import mongoose, {Schema, Types} from 'mongoose';

// No URL is stored: files are private and reached only through short-lived signed links.
export interface SubmissionAttachment {
  publicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  name: string;
  size: number;
}

export interface SubmissionDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  taskId: Types.ObjectId;
  employeeId: Types.ObjectId;
  summary: string;
  attachments: SubmissionAttachment[];
  createdAt: Date;
}

const SubmissionSchema = new Schema<SubmissionDocument>(
  {
    workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true},
    taskId: {type: Schema.Types.ObjectId, ref: 'Task', required: true},
    employeeId: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    summary: {type: String, required: true, trim: true},
    attachments: [
      {
        _id: false,
        publicId: {type: String, required: true},
        resourceType: {type: String, enum: ['image', 'raw'], required: true},
        format: {type: String, required: true},
        name: {type: String, required: true},
        size: {type: Number, required: true}
      }
    ]
  },
  {timestamps: {createdAt: true, updatedAt: false}}
);
SubmissionSchema.index({taskId: 1, createdAt: -1});

export const SubmissionModel = mongoose.model<SubmissionDocument>('Submission', SubmissionSchema, 'submissions');
