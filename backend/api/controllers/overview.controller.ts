import {Request, Response, NextFunction} from 'express';
import {overviewService} from '../services/overview.service';
import type {OverviewQuery} from '../dtos/overview.dto';

export const overviewController = {
  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const {from, to} = req.query as unknown as OverviewQuery;
      res.status(200).json(await overviewService.get(req.member!.workspaceId, new Date(from), new Date(to)));
    } catch (error) {
      next(error);
    }
  }
};
