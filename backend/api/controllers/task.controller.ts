import {Request, Response, NextFunction} from 'express';
import {taskService} from '../services/task.service';

// req.member is guaranteed by loadMember on the manager routes.
export const taskController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json({task: await taskService.create(req.member!, req.body)});
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const tasks = await taskService.listByBoard(req.member!.workspaceId, String(req.query.boardId));
      res.status(200).json({tasks});
    } catch (error) {
      next(error);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await taskService.get(req.member!.workspaceId, req.params.id));
    } catch (error) {
      next(error);
    }
  }
};
