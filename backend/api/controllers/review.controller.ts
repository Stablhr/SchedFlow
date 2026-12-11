import {Request, Response, NextFunction} from 'express';
import {reviewService} from '../services/review.service';

export const reviewController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({reviews: await reviewService.list(req.member!.workspaceId)});
    } catch (error) {
      next(error);
    }
  }
};
