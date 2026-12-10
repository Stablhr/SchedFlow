import mongoose, {Schema, Types} from 'mongoose';
import {BaseUserDocument, createBaseUserSchema} from './base/BaseUser.schema';

export type Role = 'manager' | 'employee';
export type MemberStatus = 'active' | 'deactivated';

export interface UserDocument extends BaseUserDocument {
  role: Role;
  workspaceId: Types.ObjectId | null;
  status: MemberStatus;
  joinRequest?: {workspaceId: Types.ObjectId; requestedAt: Date; declinedAt: Date | null};
}

const UserSchema = createBaseUserSchema<UserDocument>();

UserSchema.add({
  role: {type: String, enum: ['manager', 'employee'], required: true, default: 'employee'},
  workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', default: null, index: true},
  status: {type: String, enum: ['active', 'deactivated'], default: 'active'},
  joinRequest: {
    type: new Schema(
      {
        workspaceId: {type: Schema.Types.ObjectId, ref: 'Workspace', required: true},
        requestedAt: {type: Date, required: true},
        declinedAt: {type: Date, default: null}
      },
      {_id: false}
    ),
    default: undefined
  }
});

export const UserModel = mongoose.model<UserDocument>(
  'User',
  UserSchema,
  'users'
);
