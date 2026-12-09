import mongoose, {Schema, Types} from 'mongoose';

export interface InviteDocument extends mongoose.Document {
  workspaceId: Types.ObjectId;
  email: string;
  firstName: string;
  lastName: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  invitedBy: Types.ObjectId;
  createdAt: Date;
}

const InviteSchema = new Schema<InviteDocument>(
  {
    workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true},
    email: {type: String, required: true, lowercase: true, trim: true, index: true},
    firstName: {type: String, required: true, trim: true},
    lastName: {type: String, required: true, trim: true},
    tokenHash: {type: String, required: true, unique: true},
    expiresAt: {type: Date, required: true},
    acceptedAt: {type: Date, default: null},
    revokedAt: {type: Date, default: null},
    invitedBy: {type: Schema.Types.ObjectId, ref: 'User', required: true}
  },
  {timestamps: {createdAt: true, updatedAt: false}}
);

export const InviteModel = mongoose.model<InviteDocument>('Invite', InviteSchema, 'invites');
