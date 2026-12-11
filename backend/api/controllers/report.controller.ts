import {Request, Response, NextFunction} from 'express';
import {reportService} from '../services/report.service';
import type {OverviewQuery} from '../dtos/overview.dto';

export const reportController = {
  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const {from, to} = req.query as unknown as OverviewQuery;
      res.status(200).json(await reportService.get(req.member!.workspaceId, new Date(from), new Date(to)));
    } catch (error) {
      next(error);
    }
  }
};
