import {cn} from '@/lib/utils';

// Decorative placeholder; the surrounding Skeleton* layout carries the screen-reader "Loading" text.
export function Skeleton({className}: {className?: string}) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)} />;
}
