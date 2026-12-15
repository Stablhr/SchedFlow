import Link from 'next/link';
import ThemeToggle from '@/components/app/ThemeToggle';
import {buttonVariants} from '@/components/ui/button';

export default function PublicLayout({children}: {children: React.ReactNode}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1 sm:px-6">
          <Link href="/" className="text-sm font-semibold tracking-tight">
            SchedFlow
          </Link>
          <nav aria-label="Main" className="flex items-center gap-3 sm:gap-4">
            <a href="#how-it-works" className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground md:inline">
              How it works
            </a>
            <a href="#privacy" className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground md:inline">
              Privacy
            </a>
            <ThemeToggle hideLabelOnPhone className="border-input bg-card text-foreground focus-visible:ring-ring" />
            <Link
              href="/sign-in"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign In
            </Link>
            <Link href="/sign-up" className={buttonVariants({size: 'sm'})}>
              Sign Up
            </Link>
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
