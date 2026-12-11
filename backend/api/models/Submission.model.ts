import mongoose, {Schema, Types} from 'mongoose';

// No URL is stored: files are private and reached only through short-lived signed links.
export interface SubmissionAttachment {
  publicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  name: string;
  size: number;
}

export interface SubmissionReview {
  decision: 'verified' | 'sent_back';
  note?: string;
  reviewedBy: Types.ObjectId;
  reviewedAt: Date;
}

export interface SubmissionDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  taskId: Types.ObjectId;
  employeeId: Types.ObjectId;
  summary: string;
  attachments: SubmissionAttachment[];
  review?: SubmissionReview;
  createdAt: Date;
}

const ReviewSchema = new Schema<SubmissionReview>(
  {
    decision: {type: String, enum: ['verified', 'sent_back'], required: true},
    note: String,
    reviewedBy: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    reviewedAt: {type: Date, required: true}
  },
  {_id: false}
);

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
    ],
    review: {type: ReviewSchema, default: undefined}
  },
  {timestamps: {createdAt: true, updatedAt: false}}
);
SubmissionSchema.index({taskId: 1, createdAt: -1});

export const SubmissionModel = mongoose.model<SubmissionDocument>('Submission', SubmissionSchema, 'submissions');
