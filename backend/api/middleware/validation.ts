import {z} from 'zod';
import {Request, Response, NextFunction} from 'express';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';

export const validate =
  (schema: z.ZodTypeAny, source: 'body' | 'query' = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const flattened = result.error.flatten();
      const firstFieldError = Object.values(flattened.fieldErrors)
        .flat()
        .filter(Boolean)[0];
      const firstFormError = flattened.formErrors.filter(Boolean)[0];
      const message = firstFieldError ?? firstFormError ?? 'Invalid request';

      return next(new ApiError(400, ErrorCodes.VALIDATION_ERROR, message, flattened));
    }

    // shortcut: Express 4 lets us overwrite req.query; on an Express 5 upgrade store parsed query on res.locals instead.
    req[source] = result.data; // keep Zod trimmed/stripped output
    next();
  };