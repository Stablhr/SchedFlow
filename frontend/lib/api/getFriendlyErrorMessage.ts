import type {NormalizedApiError} from './types';

function isNormalizedApiError(error: unknown): error is NormalizedApiError {
  return (
    !!error &&
    typeof error === 'object' &&
    'message' in error &&
    'code' in error &&
    typeof (error as Record<string, unknown>).message === 'string' &&
    typeof (error as Record<string, unknown>).code === 'string'
  );
}

function hasStringMessage(error: unknown): error is {message: string} {
  return (
    !!error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as Record<string, unknown>).message === 'string'
  );
}

function getDuplicateKeyFriendlyMessage(rawMessage: string): string | null {
  const msg = rawMessage.toLowerCase();

  if (!msg.includes('e11000') && !msg.includes('duplicate key')) return null;

  if (
    msg.includes('phonenumber') ||
    msg.includes('phoneNumber_1'.toLowerCase())
  ) {
    return 'Phone number already exists.';
  }

  if (msg.includes('email') || msg.includes('email_1')) {
    return 'Email already exists.';
  }

  return 'Account already exists.';
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (!error) return fallback;

  if (isNormalizedApiError(error)) {
    switch (error.code) {
      case 'EMAIL_EXISTS':
        return 'Email already exists.';
      case 'PHONE_EXISTS':
        return 'Phone number already exists.';
      case 'USERNAME_EXISTS':
        return 'Username already taken.';
      case 'ALREADY_VERIFIED':
        return 'Your email is already verified. Please sign in.';
      case 'INVALID_CREDENTIALS':
        return 'Invalid email/phone number or password.';
      case 'NOT_VERIFIED':
        return 'Your email is not verified yet. Please verify your email to continue.';
      case 'INVALID_CODE':
        return 'Invalid verification code.';
      case 'EXPIRED_CODE':
        return 'Verification code expired or invalid. Please request a new code.';
      case 'USER_NOT_FOUND':
        return 'User not found.';
      case 'ACCOUNT_EXISTS':
        return 'An account already exists with this information.';
      case 'ACCOUNT_DEACTIVATED':
        return 'Your account has been deactivated. Please contact your manager.';
      case 'NO_WORKSPACE':
        return 'Your account is not part of a workspace yet. Please ask your manager for an invite.';
      case 'JOIN_CODE_INVALID':
        return "That code doesn't match any workspace. Check it with your leader.";
      case 'LEAVE_WORKSPACE_FIRST':
        return 'Leave your current workspace first.';
      case 'ALREADY_MEMBER':
        return 'This person is already in your workspace.';
      case 'INVITE_WRONG_ACCOUNT':
        return 'This invite is for a different email. Sign out and sign in with the invited email.';
      case 'ALREADY_INVITED':
        return 'This person has already been invited.';
      case 'INVITE_INVALID':
        return 'This invite link is not valid.';
      case 'INVITE_EXPIRED':
        return 'This invite has expired. Please ask for a new one.';
      case 'INVALID_ASSIGNEE':
        return "That person can't take tasks. Pick an active team member.";
      case 'TASK_ARCHIVED':
        return "This task is archived and can't be changed.";
      case 'INVALID_TRANSITION':
        return "This task can't be changed right now.";
      case 'ATTACHMENT_REQUIRED':
        return 'Please attach a file before submitting.';
      case 'INVALID_ATTACHMENT':
        return "One of your files couldn't be accepted. Use PDF, PNG, JPG, DOCX or XLSX files up to 10 MB.";
      case 'UPLOADS_NOT_CONFIGURED':
        return 'File uploads are not set up yet. Submit without a file or ask your manager.';
      case 'RATE_LIMIT_EXCEEDED':
        return 'Too many requests. Please wait a moment and try again.';
      case 'NETWORK_ERROR':
        return 'Network error. Please check your connection and try again.';
      default:
        break;
    }

    const duplicateKeyMessage = getDuplicateKeyFriendlyMessage(error.message);
    if (duplicateKeyMessage) return duplicateKeyMessage;

    if (error.message.includes('at least 8 character')) {
      return 'Password must be at least 8 characters.';
    }

    if (error.message.includes('uppercase letter')) {
      return 'Password must contain at least one uppercase letter.';
    }

    if (error.message.includes('lowercase letter')) {
      return 'Password must contain at least one lowercase letter.';
    }

    if (error.message.includes('at least one digit')) {
      return 'Password must contain at least one digit.';
    }

    if (error.message.includes('special character')) {
      return 'Password must contain at least one special character.';
    }

    if (error.message.toLowerCase().includes('invalid email')) {
      return 'Please enter a valid email address.';
    }

    return fallback;
  }

  if (hasStringMessage(error)) {
    const msg = error.message;

    const duplicateKeyMessage = getDuplicateKeyFriendlyMessage(msg);
    if (duplicateKeyMessage) return duplicateKeyMessage;

    if (msg.includes('at least 8 character')) {
      return 'Password must be at least 8 characters.';
    }

    if (msg.includes('uppercase letter')) {
      return 'Password must contain at least one uppercase letter.';
    }

    if (msg.includes('lowercase letter')) {
      return 'Password must contain at least one lowercase letter.';
    }

    if (msg.includes('at least one digit')) {
      return 'Password must contain at least one digit.';
    }

    if (msg.includes('special character')) {
      return 'Password must contain at least one special character.';
    }

    return fallback;
  }

  return fallback;
}
