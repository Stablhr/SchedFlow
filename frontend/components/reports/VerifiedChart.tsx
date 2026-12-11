import type {ReportMember} from '@/lib/api/reportApi';

const CAPTION = 'Verified completions by employee';

export function VerifiedChart({members}: {members: ReportMember[]}) {
  const max = Math.max(1, ...members.map(m => m.count));
  return (
    <>
      <ul aria-hidden="true" className="space-y-0.5">
        {members.map(m => (
          <li
            key={m.id}
            title={`${m.name}: ${m.count} verified`}
            className="grid grid-cols-[minmax(6rem,12rem)_1fr] items-center gap-3 text-sm"
          >
            <span className="truncate">
              {m.name}
              {m.status !== 'active' && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {m.status === 'left' ? 'Left' : 'Deactivated'}
                </span>
              )}
            </span>
            <span className="flex items-center gap-2">
              {m.count > 0 && (
                <span
                  className="h-5 rounded-r bg-primary"
                  style={{width: `${(m.count / max) * 85}%`}}
                />
              )}
              <span>{m.count}</span>
            </span>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{CAPTION}</caption>
        <thead>
          <tr>
            <th scope="col">Employee</th>
            <th scope="col">Verified</th>
          </tr>
        </thead>
        <tbody>
          {members.map(m => (
            <tr key={m.id}>
              <th scope="row">
                {m.name}
                {m.status !== 'active' && (m.status === 'left' ? ' (Left)' : ' (Deactivated)')}
              </th>
              <td>{m.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
