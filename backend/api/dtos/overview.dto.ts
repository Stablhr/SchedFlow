import {z} from 'zod';

const DAY = 24 * 60 * 60 * 1000;

export const overviewQueryDto = z
  .object({from: z.string().datetime({offset: true}), to: z.string().datetime({offset: true})})
  .strict()
  .refine((q) => Date.parse(q.from) < Date.parse(q.to), 'from must be before to')
  .refine((q) => Date.parse(q.to) - Date.parse(q.from) <= 31 * DAY, 'Range must be 31 days or less');

export type OverviewQuery = z.infer<typeof overviewQueryDto>;
