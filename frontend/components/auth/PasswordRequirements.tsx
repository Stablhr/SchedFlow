import {Check, Circle} from 'lucide-react';
import {PASSWORD_RULES} from '@/lib/auth/password';

export default function PasswordRequirements({id, password}: {id: string; password: string}) {
  return (
    <ul id={id} aria-label="Password requirements" className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
      {PASSWORD_RULES.map(r => {
        const met = r.test(password);
        return (
          <li key={r.label} className={`flex items-center gap-1.5 ${met ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
            {met ? <Check size={14} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" className="mx-0.5" />}
            {r.label}
            <span className="sr-only">{met ? ', done' : ', not yet'}</span>
          </li>
        );
      })}
    </ul>
  );
}
