'use client';

import {useState} from 'react';
import {useMutation} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import PasswordRequirements from '@/components/auth/PasswordRequirements';
import {changePassword} from '@/lib/api/authApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {getPasswordRuleError} from '@/lib/auth/password';

export default function ChangePasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      setSuccess(true);
    },
    // The API reuses the sign-in code here; its generic copy ("email/phone or password") would mislead.
    onError: err =>
      setError(
        (err as {code?: string})?.code === 'INVALID_CREDENTIALS'
          ? 'Your current password is incorrect.'
          : getFriendlyErrorMessage(err, 'Could not change your password. Please try again.')
      )
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(false);
    const ruleError = getPasswordRuleError(next);
    if (ruleError) return setError(ruleError);
    if (next !== confirm) return setError('The new passwords do not match.');
    setError('');
    mutation.mutate({currentPassword: current, newPassword: next});
  };

  const busy = mutation.isPending;
  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="current-password">Current password</Label>
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={e => setCurrent(e.target.value)}
          disabled={busy}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={e => setNext(e.target.value)}
          disabled={busy}
          aria-describedby="new-password-rules"
          required
        />
        <PasswordRequirements id="new-password-rules" password={next} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-new-password">Confirm new password</Label>
        <Input
          id="confirm-new-password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          onPaste={e => e.preventDefault()}
          onDrop={e => e.preventDefault()}
          disabled={busy}
          aria-describedby="confirm-new-hint"
          required
        />
        <p id="confirm-new-hint" className="text-xs text-muted-foreground">
          Type your password again. Pasting is turned off.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p role="status" className="text-sm text-primary">
        {success ? 'Password changed.' : ''}
      </p>
      <Button type="submit" disabled={busy || !current || !next || !confirm}>
        {busy ? 'Changing…' : 'Change password'}
      </Button>
    </form>
  );
}
