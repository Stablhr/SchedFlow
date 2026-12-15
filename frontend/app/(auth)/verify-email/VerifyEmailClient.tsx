'use client';

import {useMemo, useState, type FormEvent} from 'react';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator
} from '@/components/ui/input-otp';
import {resendVerificationCode, verifyCustomerEmail} from '@/lib/api/authApi';
import {
  verifyPasswordResetCode,
  resendPasswordResetCode
} from '@/lib/api/authApi';
import {safeNextPath} from '@/lib/auth/redirects';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

export default function VerifyEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const emailFromQuery = searchParams.get('email') ?? '';
  const mode = searchParams.get('mode');
  const next = safeNextPath(searchParams.get('next'));
  const signInHref = next
    ? `/sign-in?email=${encodeURIComponent(emailFromQuery)}&next=${encodeURIComponent(next)}`
    : '/sign-in';
  const isResetMode = mode === 'reset';

  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return emailFromQuery.trim().length > 0 && code.trim().length === 6;
  }, [emailFromQuery, code]);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      if (isResetMode) {
        await verifyPasswordResetCode({
          email: emailFromQuery.trim(),
          code: code.trim()
        });
        router.push(
          `/reset-password?email=${encodeURIComponent(emailFromQuery.trim())}&code=${code.trim()}`
        );
      } else {
        await verifyCustomerEmail({
          email: emailFromQuery.trim(),
          code: code.trim()
        });
        setSuccessMessage('Your email has been verified. You can now sign in.');
        router.push(signInHref);
      }
    } catch (error) {
      setErrorMessage(getFriendlyErrorMessage(error, 'Verification failed.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (isResending) return;

    setIsResending(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      if (isResetMode) {
        await resendPasswordResetCode({email: emailFromQuery.trim()});
        setSuccessMessage('Reset code resent. Please check your email.');
      } else {
        await resendVerificationCode({email: emailFromQuery.trim()});
        setSuccessMessage('Verification code resent. Please check your email.');
      }
    } catch (error) {
      setErrorMessage(getFriendlyErrorMessage(error, 'Failed to resend code.'));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          {isResetMode ? 'Check your email' : 'Verify your email'}
        </h2>
        <p className="text-sm text-muted-foreground">
          We sent a 6-digit code to{' '}
          <span className="font-medium text-foreground">{emailFromQuery || 'your email'}</span>.{' '}
          {isResetMode ? 'Enter it to reset your password.' : 'Enter it to finish creating your account.'}
        </p>
        <p className="text-xs text-muted-foreground">
          The code expires in 10 minutes. Can&apos;t find it? Check your spam folder or resend it below.
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="otp">Verification Code</Label>
          <div className="flex justify-center">
            <InputOTP
              id="otp"
              maxLength={6}
              value={code}
              onChange={(value: string) =>
                setCode(value.replace(/\D/g, '').slice(0, 6))
              }
              disabled={isSubmitting}
              autoComplete="one-time-code"
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full"
          size="lg"
          disabled={isSubmitting || !canSubmit}
        >
          {isSubmitting
            ? 'Verifying...'
            : isResetMode
              ? 'Verify & Continue'
              : 'Verify Email'}
        </Button>

        <Button
          type="button"
          variant="outline"
          className="w-full"
          size="lg"
          onClick={handleResend}
          disabled={isResending || emailFromQuery.trim().length === 0}
        >
          {isResending ? 'Resending...' : 'Resend code'}
        </Button>

        {errorMessage && (
          <div className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-foreground">
            {successMessage}
          </div>
        )}
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isResetMode ? (
          <>
            Remember your password?{' '}
            <Link
              href={signInHref}
              className="text-primary font-semibold hover:underline"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            Already verified?{' '}
            <Link
              href={signInHref}
              className="text-primary font-semibold hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
