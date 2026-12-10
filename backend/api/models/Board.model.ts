import mongoose, {Schema, Types} from 'mongoose';

export interface BoardDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  name: string;
  description: string;
  archivedAt: Date | null;
  createdAt: Date;
}

const BoardSchema = new Schema<BoardDocument>(
  {
    workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true},
    name: {type: String, required: true, trim: true},
    description: {type: String, default: '', trim: true},
    archivedAt: {type: Date, default: null}
  },
  {timestamps: {createdAt: true, updatedAt: false}}
);
BoardSchema.index({workspaceId: 1, archivedAt: 1});

export const BoardModel = mongoose.model<BoardDocument>('Board', BoardSchema, 'boards');
