'use client';

import {Suspense, useState} from 'react';
import Link from 'next/link';
import {Eye, EyeOff, Lock, Mail} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {useRouter, useSearchParams} from 'next/navigation';
import {login} from '@/lib/api/authApi';
import {getHomePath, safeNextPath} from '@/lib/auth/redirects';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';

function SignIn() {
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    searchParams.get('reason') === 'deactivated'
      ? getFriendlyErrorMessage({code: 'ACCOUNT_DEACTIVATED', message: ''}, '')
      : null
  );
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const users = await login({email, password});
      const safeNext = safeNextPath(searchParams.get('next'));
      router.push(safeNext ?? getHomePath(users.user));
    } catch (error) {
      const next = safeNextPath(searchParams.get('next'));
      // An unverified account invited by link verifies first, then returns to the invite.
      if (next && (error as {code?: string}).code === 'NOT_VERIFIED') {
        router.push(
          `/verify-email?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(next)}`
        );
        return;
      }
      setErrorMessage(getFriendlyErrorMessage(error, 'Failed to sign in'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Sign in</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email or Phone Number</Label>
          <div className="relative">
          <Mail size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            className="h-11 pl-9"
            type="text"
            placeholder="you@example.com or 09xxxxxxxxx"
            value={email}
            onChange={e => setEmail(e.target.value)}
            disabled={isSubmitting}
            required
          />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              className="h-11 pl-9 pr-10"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={isSubmitting}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              disabled={isSubmitting}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="h-11 w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </Button>

        {errorMessage && (
          <div role="alert" className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </div>
        )}
      </form>

      <div className="space-y-1 text-sm">
        <p className="text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/sign-up" className="font-semibold text-foreground hover:underline">
            Sign up
          </Link>
        </p>
        <Link href="/forgot-password" className="inline-block text-foreground hover:underline">
          Forgot password?
        </Link>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignIn />
    </Suspense>
  );
}
