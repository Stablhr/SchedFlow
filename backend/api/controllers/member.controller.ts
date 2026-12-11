import {Request, Response, NextFunction} from 'express';
import {memberService} from '../services/member.service';
import {userRepository} from '../repositories/user.repository';

export const memberController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await userRepository.listActiveEmployees(req.member!.workspaceId);
      res.status(200).json({
        members: users.map((u) => ({id: String(u.id), firstName: u.firstName, lastName: u.lastName, email: u.email}))
      });
    } catch (error) {
      next(error);
    }
  },

  async team(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({members: await memberService.team(req.member!.workspaceId)});
    } catch (error) {
      next(error);
    }
  },

  async deactivate(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({member: await memberService.deactivate(req.member!.workspaceId, req.params.id)});
    } catch (error) {
      next(error);
    }
  },

  async reactivate(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({member: await memberService.reactivate(req.member!.workspaceId, req.params.id)});
    } catch (error) {
      next(error);
    }
  }
};
