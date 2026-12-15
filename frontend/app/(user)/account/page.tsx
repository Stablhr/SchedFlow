'use client';

import PageHeader from '@/components/app/PageHeader';
import ThemeToggle from '@/components/app/ThemeToggle';
import ChangePasswordForm from '@/components/account/ChangePasswordForm';
import {useMeQuery} from '@/lib/hooks/auth/useMeQuery';

export default function AccountPage() {
  const user = useMeQuery().data?.user;
  if (!user) return null; // RoleGuard shows the loader until /me is ready

  const rows = [
    ['Name', `${user.firstName} ${user.lastName}`],
    ['Email', user.email],
    ['Role', user.role === 'manager' ? 'Manager' : 'Employee'],
    ['Workspace', user.workspace?.name ?? 'No workspace yet']
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Account" subtitle="Your profile, password and display settings." />

      <section aria-labelledby="profile-heading" className="surface-card space-y-4 p-4 sm:p-6">
        <h2 id="profile-heading" className="text-lg font-semibold">Profile</h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[8rem_1fr]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="break-words font-medium max-sm:mb-1">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="password-heading" className="surface-card space-y-4 p-4 sm:p-6">
        <h2 id="password-heading" className="text-lg font-semibold">Password</h2>
        <ChangePasswordForm />
      </section>

      <section aria-labelledby="display-heading" className="surface-card space-y-3 p-4 sm:p-6">
        <div>
          <h2 id="display-heading" className="text-lg font-semibold">Display</h2>
          <p className="text-sm text-muted-foreground">
            Choose light or dark, or follow your device. Saved on this browser.
          </p>
        </div>
        <ThemeToggle className="border-input bg-card text-foreground focus-visible:ring-ring" />
      </section>
    </div>
  );
}
