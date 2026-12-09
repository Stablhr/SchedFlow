import {z} from 'zod';
import {passwordSchema} from './auth.dto';

const token = z.string().regex(/^[a-f0-9]{64}$/, 'Invalid token');

export const createInviteDto = z.object({
  email: z.string().trim().toLowerCase().email(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80)
});

export const inviteTokenDto = z.object({token});

export const acceptInviteDto = z.object({token, password: passwordSchema});
