import {z} from 'zod';

export const joinDto = z.object({code: z.string().min(1).max(32)});
