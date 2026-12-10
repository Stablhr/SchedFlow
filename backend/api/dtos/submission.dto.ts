import {z} from 'zod';

export const submitWorkDto = z.object({
  summary: z.string().trim().min(1).max(2000),
  attachments: z
    .array(
      z.object({
        publicId: z.string().min(1).max(300),
        resourceType: z.enum(['image', 'raw']),
        name: z.string().trim().min(1).max(200)
      })
    )
    .max(5)
    .default([])
});

export type SubmitWorkInput = z.infer<typeof submitWorkDto>;
