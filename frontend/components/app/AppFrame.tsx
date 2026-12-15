'use client';

import {useEffect, useRef, useState} from 'react';
import {usePathname} from 'next/navigation';
import {Menu, X} from 'lucide-react';
import AppSidebar, {SidebarContent, type AppRole} from '@/components/app/AppSidebar';

// Sidebar from lg up; below that a top bar whose Menu button opens the same nav in a native modal <dialog>
// (focus trap and Escape come from showModal()).
export default function AppFrame({
  role,
  children
}: {
  role: AppRole;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const pathname = usePathname();

  // From lg up only <main> scrolls, so the browser's scroll-to-top on navigation no longer applies; do it here.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Native close event (Escape, backdrop, links, Close menu) resets the state so aria-expanded follows.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClose = () => {
      setOpen(false);
      menuBtn.current?.focus();
    };
    d.addEventListener('close', onClose);
    return () => d.removeEventListener('close', onClose);
  }, []);

  // Resizing up to lg hides the drawer; close it so the page isn't left inert.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div className="flex min-h-screen flex-col gap-4 p-4 lg:h-dvh lg:min-h-0 lg:flex-row lg:gap-6 lg:overflow-hidden lg:p-6">
      <header className="flex items-center justify-between rounded-2xl bg-sidebar px-4 py-3 text-sidebar-foreground lg:hidden">
        <p className="text-lg font-bold">SchedFlow</p>
        <button
          ref={menuBtn}
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="app-drawer"
          onClick={() => setOpen(true)}
          className="inline-flex size-11 items-center justify-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      <AppSidebar role={role} />

      <dialog
        ref={dialogRef}
        id="app-drawer"
        aria-label="Menu"
        className="m-0 h-full max-h-none w-72 max-w-[85vw] bg-sidebar p-0 text-sidebar-foreground backdrop:bg-black/50"
      >
        {open && (
          <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="inline-flex size-11 items-center justify-center self-end rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <X size={22} aria-hidden="true" />
            </button>
            <SidebarContent role={role} onNavigate={() => setOpen(false)} />
          </div>
        )}
      </dialog>

      <main
        ref={mainRef}
        className="min-w-0 flex-1 space-y-4 lg:-my-6 lg:-mr-6 lg:overflow-y-auto lg:py-6 lg:pr-6"
      >
        {children}
      </main>
    </div>
  );
}
