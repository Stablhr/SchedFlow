import {Request, Response, NextFunction} from 'express';
import {submissionService} from '../services/submission.service';

// req.member is guaranteed by loadMember.
export const submissionController = {
  async signUpload(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await submissionService.signUpload(req.member!, req.params.id));
    } catch (error) {
      next(error);
    }
  },

  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await submissionService.submit(req.member!, req.params.id, req.body));
    } catch (error) {
      next(error);
    }
  },

  async attachmentUrl(req: Request, res: Response, next: NextFunction) {
    try {
      // Only plain digit strings count as an index.
      const index = /^\d+$/.test(req.params.index) ? Number(req.params.index) : -1;
      res.status(200).json(await submissionService.attachmentUrl(req.member!, req.params.id, index));
    } catch (error) {
      next(error);
    }
  }
};
