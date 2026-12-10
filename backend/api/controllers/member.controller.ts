import {Request, Response, NextFunction} from 'express';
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
  }
};
