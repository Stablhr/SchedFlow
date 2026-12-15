import {Skeleton} from '@/components/ui/skeleton';
import {cn} from '@/lib/utils';

// Each layout announces itself once as "Loading"; the grey shapes inside are hidden from screen readers.
function Busy({label, className, children}: {label: string; className?: string; children: React.ReactNode}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const range = (n: number) => Array.from({length: n}, (_, i) => i);

/** Counter tiles, e.g. Overview and Reports. */
export function SkeletonCounters({count = 4, className}: {count?: number; className?: string}) {
  return (
    <Busy label="Loading" className={cn('grid grid-cols-2 gap-4', count === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3', className)}>
      {range(count).map(i => (
        <div key={i} className="surface-card space-y-3 p-4 sm:p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-12" />
        </div>
      ))}
    </Busy>
  );
}

/** Rows of a list: avatar-free name + detail line, optional trailing button. */
export function SkeletonRows({count = 3, action = false, label = 'Loading'}: {count?: number; action?: boolean; label?: string}) {
  return (
    <Busy label={label} className="divide-y">
      {range(count).map(i => (
        <div key={i} className="flex items-center justify-between gap-4 py-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          {action && <Skeleton className="h-9 w-20" />}
        </div>
      ))}
    </Busy>
  );
}

/** Task cards in a grid (Reviews, My tasks, board columns). */
export function SkeletonCards({count = 3, className}: {count?: number; className?: string}) {
  return (
    <Busy label="Loading" className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3', className)}>
      {range(count).map(i => (
        <div key={i} className="surface-card space-y-3 p-4">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
        </div>
      ))}
    </Busy>
  );
}

/** A task detail page: title, flags, body. */
export function SkeletonDetail() {
  return (
    <Busy label="Loading task" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-8 w-2/3" />
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      </div>
      <div className="surface-card space-y-3 p-4 sm:p-6">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="surface-card space-y-3 p-4 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </Busy>
  );
}

/** A short form (accept-invite). */
export function SkeletonForm({fields = 3}: {fields?: number}) {
  return (
    <Busy label="Loading" className="w-full space-y-4">
      <Skeleton className="h-8 w-1/2" />
      {range(fields).map(i => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      <Skeleton className="h-11 w-full" />
    </Busy>
  );
}
