import mongoose, {Schema, Types} from 'mongoose';

export interface WorkspaceDocument extends mongoose.Document {
  name: string;
  ownerId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<WorkspaceDocument>(
  {
    name: {type: String, required: true, trim: true},
    ownerId: {type: Schema.Types.ObjectId, ref: 'User', required: true}
  },
  {timestamps: true}
);

export const WorkspaceModel = mongoose.model<WorkspaceDocument>(
  'Workspace',
  WorkspaceSchema,
  'workspaces'
);
