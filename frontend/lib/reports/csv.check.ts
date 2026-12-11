import assert from 'node:assert/strict';
import {buildCsv} from './csv.ts';

const row = {
  employee: 'Ana, "A"',
  task: '=SUM(A1)',
  board: 'Line\nbreak',
  verifiedAt: '2026-12-09 10:05',
  dueDate: ''
};
const csv = buildCsv([row, {...row, employee: '-x', task: '@y', board: '+z'}]);
assert.equal(csv.charCodeAt(0), 0xfeff);
assert.equal(
  csv,
  '\uFEFFEmployee,Task,Board,Verified at,Due date\r\n' +
    '"Ana, ""A""",\'=SUM(A1),"Line\nbreak",2026-12-09 10:05,\r\n' +
    "'-x,'@y,'+z,2026-12-09 10:05,\r\n"
);
assert.equal(buildCsv([]), '\uFEFFEmployee,Task,Board,Verified at,Due date\r\n');
console.log('csv.check ok');

// A leading tab or CR is also neutralised (names are not trimmed on sign-up).
assert.ok(buildCsv([{employee: '\t=HYPERLINK("x")', task: 't', board: 'b', verifiedAt: 'v', dueDate: ''}]).includes(`'\t=HYPERLINK`));
console.log('csv tab guard ok');
