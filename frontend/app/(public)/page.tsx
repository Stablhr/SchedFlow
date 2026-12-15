import Link from 'next/link';
import {ArrowRight, CheckCircle2, ClipboardList, EyeOff, LineChart, ShieldCheck} from 'lucide-react';
import {buttonVariants} from '@/components/ui/button';

const STEPS = [
  {icon: ClipboardList, title: 'Assign', description: 'Create boards and assign tasks with due dates and checklists.'},
  {icon: LineChart, title: 'Track', description: 'See progress, overdue and stalled work at a glance.'},
  {icon: CheckCircle2, title: 'Review', description: 'Verify submitted work or send it back with a note.'}
];

const PROMISES = [
  'Only task updates are tracked',
  'No screenshots, keystrokes or online status',
  'Leaders and employees see what their role needs'
];

// Static preview of the Overview page; decorative, so hidden from screen readers.
function ProductPreview() {
  const counters = [
    ['In progress', '8'],
    ['Ready to review', '3'],
    ['Overdue', '1'],
    ['Verified this week', '12']
  ];
  const rows = [
    ['Write launch blog post', 'Awaiting review', 'bg-primary/15 text-primary'],
    ['Update client report', 'Overdue', 'bg-destructive/15 text-destructive'],
    ['Prepare demo slides', 'Verified', 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400']
  ];
  return (
    <div aria-hidden="true" className="surface-card w-full max-w-md p-4 text-left shadow-xl">
      <div className="mb-3 flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-destructive/60" />
        <span className="size-2.5 rounded-full bg-amber-400/70" />
        <span className="size-2.5 rounded-full bg-emerald-500/60" />
        <span className="ml-2 text-xs font-medium text-muted-foreground">Overview</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {counters.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-background">
        {rows.map(([task, status, tone]) => (
          <li key={task} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className="truncate">{task}</span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Each section fills the screen below the sticky header (3.5rem plus its 1px border).
const FULL = 'min-h-[calc(100dvh-3.5rem-1px)] scroll-mt-14';

export default function HomePage() {
  return (
    <>
      <section className={`mx-auto grid max-w-6xl grid-cols-1 content-center items-center gap-8 px-6 py-8 lg:grid-cols-2 lg:gap-12 ${FULL}`}>
        <div className="text-center lg:text-left">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck size={14} className="text-primary" aria-hidden="true" />
            Accountability without surveillance
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Less chasing. <span className="text-primary">More clarity.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground lg:mx-0">
            SchedFlow helps leaders assign work, see progress and review submissions — without
            watching anyone&apos;s screen.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link href="/sign-up" className={buttonVariants({size: 'lg'})}>
              Get started <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/sign-in" className={buttonVariants({variant: 'outline', size: 'lg'})}>
              Sign in
            </Link>
          </div>
        </div>
        <div className="flex justify-center lg:justify-end">
          <ProductPreview />
        </div>
      </section>

      <section id="how-it-works" className={`flex flex-col justify-center border-t border-border bg-card/40 px-6 py-12 ${FULL}`}>
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold tracking-tight">How it works</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
            One cycle for every task: assign it, follow it, review it.
          </p>
          <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {STEPS.map(({icon: Icon, title, description}, i) => (
              <li key={title} className="surface-card p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold">
                    <span className="sr-only">Step {i + 1}: </span>
                    {title}
                  </h3>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="privacy" className={`flex flex-col justify-center border-t border-border px-6 py-12 ${FULL}`}>
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Clarity, not surveillance</h2>
            <p className="mt-3 text-muted-foreground">
              SchedFlow tracks task activity, not online presence. Your team is measured by the
              work they finish.
            </p>
          </div>
          <ul className="space-y-3">
            {PROMISES.map(p => (
              <li key={p} className="surface-card flex items-center gap-3 px-4 py-3 text-sm">
                <EyeOff size={16} className="shrink-0 text-primary" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className={`flex flex-col border-t border-border ${FULL}`}>
      <section className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready for a calmer week?</h2>
        <p className="mt-3 text-muted-foreground">Create a workspace and invite your team in minutes.</p>
        <Link href="/sign-up" className={`${buttonVariants({size: 'lg'})} mt-6`}>
          Get started
        </Link>
      </section>

      <footer className="border-t border-border px-6 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">SchedFlow</span>
          <span>© {new Date().getFullYear()} SchedFlow. A little clarity. A better flow.</span>
        </div>
      </footer>
      </div>
    </>
  );
}
