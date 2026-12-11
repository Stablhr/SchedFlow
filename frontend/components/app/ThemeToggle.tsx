'use client';

import {useEffect, useId, useState} from 'react';
import {THEME_KEY, normalizeTheme, resolveTheme, type ThemeChoice} from '@/lib/theme/theme';

const THEME_EVENT = 'schedflow-theme-change';

const mq = () => window.matchMedia('(prefers-color-scheme: dark)');

function apply(choice: ThemeChoice) {
  document.documentElement.classList.toggle('dark', resolveTheme(choice, mq().matches) === 'dark');
}

// "System" follows the OS scheme live while this is mounted (only on layouts that mount a toggle).
export default function ThemeToggle({className = '', hideLabelOnPhone = false}: {className?: string; hideLabelOnPhone?: boolean}) {
  const id = useId();
  const [choice, setChoice] = useState<ThemeChoice>('system');

  useEffect(() => {
    // Sync from storage after hydration (server render can't know it).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(normalizeTheme(localStorage.getItem(THEME_KEY)));
    // Other mounted toggles announce changes so every instance (and its System listener) stays in sync.
    const sync = () => setChoice(normalizeTheme(localStorage.getItem(THEME_KEY)));
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  useEffect(() => {
    if (choice !== 'system') return;
    const m = mq();
    const onChange = () => apply('system');
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, [choice]);

  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <label htmlFor={id} className={hideLabelOnPhone ? 'sr-only sm:not-sr-only' : undefined}>Appearance</label>
      <select
        id={id}
        value={choice}
        onChange={e => {
          const next = normalizeTheme(e.target.value);
          setChoice(next);
          localStorage.setItem(THEME_KEY, next);
          apply(next);
          window.dispatchEvent(new Event(THEME_EVENT));
        }}
        className={`rounded-full border px-3 py-1 outline-none focus-visible:ring-2 ${className}`}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  );
}
