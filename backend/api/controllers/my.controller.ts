import {Request, Response, NextFunction} from 'express';
import {taskService} from '../services/task.service';
import {boardService} from '../services/board.service';

// req.member is guaranteed by loadMember on the employee routes.
export const myController = {
  async boards(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({boards: await boardService.listNames(req.member!.workspaceId)});
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({tasks: await taskService.listMine(req.member!)});
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const member = req.member!;
      res.status(201).json({task: await taskService.create(member, {...req.body, assigneeId: member.userId})});
    } catch (error) {
      next(error);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const member = req.member!;
      // submissions are added in a later task.
      res.status(200).json({...(await taskService.get(member.workspaceId, req.params.id, member.userId)), submissions: []});
    } catch (error) {
      next(error);
    }
  },

  async setStatus(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await taskService.setStatus(req.member!, req.params.id, req.body));
    } catch (error) {
      next(error);
    }
  },

  async tick(req: Request, res: Response, next: NextFunction) {
    try {
      // Number('') / Number('x') are 0 / NaN: only plain digit strings count as an index.
      const index = /^\d+$/.test(req.params.index) ? Number(req.params.index) : -1;
      res.status(200).json(await taskService.tickChecklist(req.member!, req.params.id, index, req.body.done));
    } catch (error) {
      next(error);
    }
  }
};
