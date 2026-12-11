// No imports on purpose: csv.check.ts runs this file directly with plain Node.

export type CsvRow = {
  employee: string;
  task: string;
  board: string;
  verifiedAt: string;
  dueDate: string;
};

function cell(value: string): string {
  // Leading = + - @ (or a tab/CR before one) would run as a spreadsheet formula, so neutralise it.
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function buildCsv(rows: CsvRow[]): string {
  const lines = [
    ['Employee', 'Task', 'Board', 'Verified at', 'Due date'],
    ...rows.map(r => [r.employee, r.task, r.board, r.verifiedAt, r.dueDate])
  ];
  return '\uFEFF' + lines.map(l => l.map(cell).join(',')).join('\r\n') + '\r\n';
}
