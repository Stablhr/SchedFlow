'use client';

import {useEffect, useId, useState} from 'react';
import {THEME_KEY, normalizeTheme, resolveTheme, type ThemeChoice} from '@/lib/theme/theme';

const mq = () => window.matchMedia('(prefers-color-scheme: dark)');

function apply(choice: ThemeChoice) {
  document.documentElement.classList.toggle('dark', resolveTheme(choice, mq().matches) === 'dark');
}

// The inline script in app/layout.tsx keeps "System" following the OS.
export default function ThemeToggle({className = ''}: {className?: string}) {
  const id = useId();
  const [choice, setChoice] = useState<ThemeChoice>('system');

  useEffect(() => {
    // Sync from storage after hydration (server render can't know it).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(normalizeTheme(localStorage.getItem(THEME_KEY)));
  }, []);

  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <label htmlFor={id}>Appearance</label>
      <select
        id={id}
        value={choice}
        onChange={e => {
          const next = normalizeTheme(e.target.value);
          setChoice(next);
          localStorage.setItem(THEME_KEY, next);
          apply(next);
        }}
        className={`min-h-10 max-md:min-h-11 rounded-md border px-3 py-1 outline-none focus-visible:ring-2 ${className}`}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  );
}
