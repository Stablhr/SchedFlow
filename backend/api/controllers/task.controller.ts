import {Request, Response, NextFunction} from 'express';
import {reviewService} from '../services/review.service';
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
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await taskService.update(req.member!, req.params.id, req.body));
    } catch (error) {
      next(error);
    }
  },

  async reassign(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await taskService.reassign(req.member!, req.params.id, req.body.assigneeId));
    } catch (error) {
      next(error);
    }
  },

  async review(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await reviewService.review(req.member!, req.params.id, req.body));
    } catch (error) {
      next(error);
    }
  },

  async archive(req: Request, res: Response, next: NextFunction) {
    try {
      await taskService.archive(req.member!, req.params.id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
};
