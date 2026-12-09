import {Request, Response, NextFunction} from 'express';
import {boardService} from '../services/board.service';

// req.member is guaranteed by loadMember on the manager routes.
export const boardController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({boards: await boardService.list(req.member!.workspaceId)});
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json({board: await boardService.create(req.member!, req.body)});
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({board: await boardService.update(req.member!.workspaceId, req.params.id, req.body)});
    } catch (error) {
      next(error);
    }
  },

  async archive(req: Request, res: Response, next: NextFunction) {
    try {
      await boardService.archive(req.member!.workspaceId, req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
};
