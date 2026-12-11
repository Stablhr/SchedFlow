import Link from 'next/link';
import {buttonVariants} from '@/components/ui/button';

const STEPS = [
  {title: 'Assign', description: 'Create boards, assign tasks with due dates and checklists.'},
  {title: 'Track', description: 'See progress, overdue and stalled work at a glance.'},
  {title: 'Review', description: 'Verify submitted work or send it back with a note.'}
];

export default function HomePage() {
  return (
    <>
      <section className="flex flex-col items-center px-6 pt-24 pb-20 text-center sm:pt-32">
        <p className="mb-4 text-sm font-medium text-primary">A little clarity. A better flow.</p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Less chasing. More clarity.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          SchedFlow helps leaders assign work, see progress and review submissions — without
          watching anyone&apos;s screen.
        </p>
        <div className="mt-10 flex gap-4">
          <Link href="/sign-up" className={buttonVariants({size: 'lg'})}>
            Get started
          </Link>
          <Link href="/sign-in" className={buttonVariants({variant: 'outline', size: 'lg'})}>
            Sign in
          </Link>
        </div>
      </section>

      <section className="border-t border-border px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-bold tracking-tight">How it works</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {STEPS.map(s => (
              <div key={s.title} className="surface-card p-6">
                <h3 className="text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-8 text-center">
        <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} SchedFlow</p>
      </footer>
    </>
  );
}
