import {Request, Response, NextFunction} from 'express';
import {inviteService} from '../services/invite.service';

// req.member is guaranteed by loadMember on the manager routes.
export const inviteController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json({invite: await inviteService.create(req.member!, req.body)});
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({invites: await inviteService.listPending(req.member!.workspaceId)});
    } catch (error) {
      next(error);
    }
  },

  async revoke(req: Request, res: Response, next: NextFunction) {
    try {
      await inviteService.revoke(req.member!.workspaceId, req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },

  async lookup(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await inviteService.lookup(req.body.token));
    } catch (error) {
      next(error);
    }
  },

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json(await inviteService.join(req.auth!.userId, req.body.token));
    } catch (error) {
      next(error);
    }
  },

  async accept(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await inviteService.accept(req.body.token, req.body.password));
    } catch (error) {
      next(error);
    }
  }
};
