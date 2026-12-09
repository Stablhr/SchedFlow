import {z} from 'zod';

const name = z.string().trim().min(1).max(60);
const description = z.string().trim().max(300);

export const createBoardDto = z.object({name, description: description.default('')});

export const updateBoardDto = z
  .object({name: name.optional(), description: description.optional()})
  .refine((d) => d.name !== undefined || d.description !== undefined, 'Nothing to update');
