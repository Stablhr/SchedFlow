'use client';

import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ChevronLeft, ChevronRight, Download} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {VerifiedChart} from '@/components/reports/VerifiedChart';
import {reportApi, type Report} from '@/lib/api/reportApi';
import {getFriendlyErrorMessage} from '@/lib/api/getFriendlyErrorMessage';
import {buildCsv} from '@/lib/reports/csv';
import {lastWeekRange, weekRange} from '@/lib/tasks/time';
import PageHeader from '@/components/app/PageHeader';
import AssignTaskButton from '@/components/tasks/AssignTaskButton';
import {SkeletonCards, SkeletonCounters} from '@/components/app/Skeletons';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthDay = (d: Date) =>
  d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});

function Counter({label, value, sub}: {label: string; value: number; sub?: string}) {
  return (
    <div className="surface-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{value}</p>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

function downloadCsv(data: Report, monday: Date) {
  const rows = data.verified.map(t => {
    const v = new Date(t.verifiedAt);
    return {
      employee: t.assigneeName,
      task: t.title,
      board: t.boardName,
      verifiedAt: `${ymd(v)} ${pad(v.getHours())}:${pad(v.getMinutes())}`,
      dueDate: t.dueDate ?? ''
    };
  });
  const url = URL.createObjectURL(
    new Blob([buildCsv(rows)], {type: 'text/csv;charset=utf-8'})
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `schedflow-verified-${ymd(monday)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [now] = useState(() => new Date());
  const [range, setRange] = useState(() => lastWeekRange(now));
  const isCurrentWeek = range.to.getTime() > now.getTime();

  const move = (days: number) => {
    const d = new Date(range.from);
    d.setDate(d.getDate() + days);
    setRange(weekRange(d));
  };
  const sunday = new Date(range.to);
  sunday.setDate(sunday.getDate() - 1);

  const report = useQuery({
    queryKey: ['reports', range.from.toISOString()],
    queryFn: () => reportApi.get(range.from, range.to)
  });
  const data = report.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="A simple view of work completed." action={<AssignTaskButton />} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous week"
            onClick={() => move(-7)}
          >
            <ChevronLeft />
          </Button>
          <p className="text-center sm:min-w-56 text-sm font-medium">
            Week of {monthDay(range.from)} – {monthDay(sunday)},{' '}
            {sunday.getFullYear()}
          </p>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next week"
            disabled={isCurrentWeek}
            onClick={() => move(7)}
          >
            <ChevronRight />
          </Button>
        </div>
        <Button
          variant="outline"
          disabled={!data}
          onClick={() => data && downloadCsv(data, range.from)}
        >
          <Download aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      {report.isError ? (
        <div role="alert" className="surface-card space-y-3 p-4 sm:p-6 text-sm">
          <p className="text-destructive">
            {getFriendlyErrorMessage(report.error, 'Unable to load the report.')}
          </p>
          <Button size="sm" onClick={() => report.refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className="space-y-6"><SkeletonCounters count={3} /><SkeletonCards count={1} className="md:grid-cols-1 xl:grid-cols-1" /></div>
      ) : (
        <>
          <section
            aria-label="Counters"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Counter label="Verified tasks" value={data.verified.length} />
            <Counter label="Team members" value={data.members.length} />
            <Counter
              label="Pending reviews"
              value={data.pendingReviews}
              sub="Not counted"
            />
          </section>

          <section
            className="surface-card space-y-4 p-4 sm:p-6"
            aria-labelledby="chart-h"
          >
            <h2 id="chart-h" className="text-xl font-semibold">
              Verified completions by employee
            </h2>
            {data.verified.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No verified tasks this week.
              </p>
            )}
            <VerifiedChart members={data.members} />
          </section>
        </>
      )}
    </div>
  );
}
