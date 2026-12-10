import {Request, Response, NextFunction} from 'express';
import {joinService} from '../services/join.service';

type Handler = (req: Request, res: Response) => Promise<void>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

export const joinController = {
  status: wrap(async (req, res) => {
    res.status(200).json(await joinService.status(req.auth!.userId));
  }),
  request: wrap(async (req, res) => {
    res.status(200).json(await joinService.requestJoin(req.auth!.userId, req.body.code));
  }),
  cancel: wrap(async (req, res) => {
    await joinService.cancel(req.auth!.userId);
    res.status(204).end();
  }),
  leave: wrap(async (req, res) => {
    await joinService.leave(req.auth!.userId);
    res.status(204).end();
  }),

  getCode: wrap(async (req, res) => {
    res.status(200).json(await joinService.getJoinCode(req.member!.workspaceId));
  }),
  resetCode: wrap(async (req, res) => {
    res.status(200).json(await joinService.resetJoinCode(req.member!.workspaceId));
  }),
  listRequests: wrap(async (req, res) => {
    res.status(200).json(await joinService.listRequests(req.member!.workspaceId));
  }),
  approve: wrap(async (req, res) => {
    await joinService.resolve(req.member!.workspaceId, req.params.userId, 'approve');
    res.status(204).end();
  }),
  decline: wrap(async (req, res) => {
    await joinService.resolve(req.member!.workspaceId, req.params.userId, 'decline');
    res.status(204).end();
  })
};
