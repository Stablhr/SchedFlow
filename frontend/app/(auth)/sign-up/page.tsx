'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Eye, EyeOff, UserPlus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {useRouter} from 'next/navigation';
import {registerCustomer} from '@/lib/api/authApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {getPasswordRuleError} from '@/lib/auth/password';
import PasswordRequirements from '@/components/auth/PasswordRequirements';

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<'manager' | 'employee'>('manager');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const ruleError = getPasswordRuleError(password);
    if (ruleError) {
      setErrorMessage(ruleError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please try again.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await registerCustomer({
        firstName,
        lastName,
        username,
        email,
        password,
        role,
        ...(role === 'manager' && {workspaceName})
      });
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (error) {
      setErrorMessage(
        getFriendlyErrorMessage(
          error,
          'Unable to create your account. Please try again.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

   return (
    <div className="flex min-h-0 flex-col gap-5">
      <div className="shrink-0 space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Create an account
        </h2>
        <p className="text-sm text-muted-foreground">
          Set up your workspace or join your team.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
        {/* Only the fields scroll; heading, Create Account and the sign-in link stay in view. */}
        <div className="no-scrollbar relative -mx-2 min-h-0 space-y-4 overflow-x-hidden overflow-y-auto px-2 pb-2">
        <div className="space-y-2">
          <Label htmlFor="firstName">First Name</Label>
          <Input
            id="firstName"
            type="text"
            placeholder="Juan"
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

          <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            type="text"
            placeholder="Dela Cruz"
            value={lastName}
            onChange={e => setLastName(e.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

         <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            type="text"
            placeholder="user@123"
            value={username}
            onChange={e => setUsername(e.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">I&apos;m signing up as</legend>
          {(
            [
              ['manager', "I'm a leader"],
              ['employee', "I'm an employee"]
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                disabled={isSubmitting}
                className="accent-primary"
              />
              {label}
            </label>
          ))}
        </fieldset>

        {role === 'manager' && (
          <div className="space-y-2">
            <Label htmlFor="workspaceName">Workspace name</Label>
            <Input
              id="workspaceName"
              type="text"
              placeholder="e.g. Dynamic VA"
              maxLength={80}
              value={workspaceName}
              onChange={e => setWorkspaceName(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={isSubmitting}
              autoComplete="new-password"
              aria-describedby="password-rules"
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
          <PasswordRequirements id="password-rules" password={password} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <Input
            id="confirmPassword"
            placeholder="••••••••"
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            disabled={isSubmitting}
            autoComplete="new-password"
            onPaste={e => e.preventDefault()}
            onDrop={e => e.preventDefault()}
            aria-describedby="confirm-hint"
            required
          />
          <p id="confirm-hint" className="text-xs text-muted-foreground">Type your password again. Pasting is turned off.</p>
        </div>
        </div>

        <div className="shrink-0 space-y-3 border-t border-border pt-4">
        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
        >
          <UserPlus size={18} />
          {isSubmitting ? 'Creating account...' : 'Create Account'}
        </Button>

        {errorMessage && (
          <div role="alert" className="rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </div>
        )}
        </div>
      </form>

      <p className="shrink-0 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          href="/sign-in"
          className="text-primary font-semibold hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}