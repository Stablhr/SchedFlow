import {isValidObjectId, Types} from 'mongoose';
import {submissionRepository} from '../repositories/submission.repository';
import {taskRepository} from '../repositories/task.repository';
import {fileStorage} from './fileStorage';
import {detailOf, findMineOpen, record, type Member} from './task.service';
import {ApiError} from '../utils/error';
import {ErrorCodes} from '../constants/errorCodes';
import type {Role} from '../models/User.model';
import type {SubmitWorkInput} from '../dtos/submission.dto';

const MAX_BYTES = 10 * 1024 * 1024;
const FORMATS = ['pdf', 'png', 'jpg', 'docx', 'xlsx'];

const folderOf = (workspaceId: string, taskId: string) => `schedflow/${workspaceId}/${taskId}`;
const notConfigured = () => new ApiError(503, ErrorCodes.UPLOADS_NOT_CONFIGURED, 'File uploads are not configured');

// My unarchived task (404), not yet submitted (409 from findMineOpen), and in progress (409).
async function findMineInProgress(member: Member, id: string) {
  const task = await findMineOpen(member, id);
  if (task.status !== 'in_progress') throw new ApiError(409, ErrorCodes.INVALID_TRANSITION, 'Start the task before submitting work');
  return task;
}

export const submissionService = {
  async signUpload(member: Member, taskId: string) {
    if (!fileStorage.isConfigured()) throw notConfigured();
    const task = await findMineInProgress(member, taskId);
    return fileStorage.signUpload(folderOf(member.workspaceId, String(task.id)));
  },

  async submit(member: Member, taskId: string, dto: SubmitWorkInput) {
    const task = await findMineInProgress(member, taskId);
    if (task.attachmentRequired && !dto.attachments.length) throw new ApiError(400, ErrorCodes.ATTACHMENT_REQUIRED, 'This task needs at least one file');
    if (dto.attachments.length && !fileStorage.isConfigured()) throw notConfigured();

    // Trust Cloudinary's record, not the client's claims.
    const folder = folderOf(member.workspaceId, String(task.id));
    const found = await Promise.all(dto.attachments.map((a) => fileStorage.inspect(a.publicId, a.resourceType)));
    const attachments = dto.attachments.map((a, i) => {
      const file = found[i];
      // A file outside this task's folder may belong to someone else: reject it without deleting.
      if (!file || file.folder !== folder) throw new ApiError(400, ErrorCodes.INVALID_ATTACHMENT, `"${a.name}" was not uploaded for this task`);
      if (file.bytes > MAX_BYTES || !FORMATS.includes(file.format)) {
        void fileStorage.remove(a.publicId, a.resourceType);
        throw new ApiError(400, ErrorCodes.INVALID_ATTACHMENT, `"${a.name}" must be a PDF, PNG, JPG, DOCX or XLSX file up to 10 MB`);
      }
      return {publicId: a.publicId, resourceType: a.resourceType, format: file.format, name: a.name, size: file.bytes};
    });

    // A double click sends two requests: only the one that claims the task writes a submission.
    const claimed = await taskRepository.claimSubmit(String(task.id), member.workspaceId, member.userId);
    if (!claimed) throw new ApiError(409, ErrorCodes.INVALID_TRANSITION, 'Task is already submitted');
    let submission;
    try {
      submission = await submissionRepository.create({
        workspaceId: member.workspaceId as unknown as Types.ObjectId,
        taskId: claimed.id as Types.ObjectId,
        employeeId: member.userId as unknown as Types.ObjectId,
        summary: dto.summary,
        attachments
      });
    } catch (error) {
      await taskRepository.unclaimSubmit(String(claimed.id)).catch(() => undefined); // best effort
      throw error;
    }
    await record(member, claimed, 'submitted', {submissionId: String(submission.id), files: attachments.length});
    return {task: await detailOf(claimed, member.workspaceId)};
  },

  // The workspace manager, or the employee the task is currently assigned to; anything else is a 404.
  async attachmentUrl(member: Member & {role: Role}, submissionId: string, index: number) {
    if (!fileStorage.isConfigured()) throw notConfigured();
    const notFound = new ApiError(404, ErrorCodes.NOT_FOUND, 'File not found');
    const submission = isValidObjectId(submissionId) ? await submissionRepository.findInWorkspace(submissionId, member.workspaceId) : null;
    const file = submission?.attachments[index];
    if (!submission || !file) throw notFound;
    if (member.role !== 'manager') {
      const task = await taskRepository.findInWorkspace(String(submission.taskId), member.workspaceId);
      if (!task || task.archivedAt || String(task.assigneeId) !== member.userId) throw notFound;
    }
    return {url: fileStorage.signedUrl({publicId: file.publicId, resourceType: file.resourceType, format: file.format})};
  }
};
