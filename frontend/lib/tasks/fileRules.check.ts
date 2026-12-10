import assert from 'node:assert/strict';
import {MAX_BYTES, validateFiles} from './fileRules.ts';

const f = (name: string, size = 1) => ({name, size});
const four = [f('1.pdf'), f('2.pdf'), f('3.pdf'), f('4.pdf')];
assert.equal(validateFiles([], [f('a.PDF'), f('b.jpeg')]), null);
assert.match(validateFiles([], [f('a.exe')])!, /a\.exe/);
assert.match(validateFiles([], [f('noext')])!, /noext/);
assert.match(validateFiles([], [f('big.png', MAX_BYTES + 1)])!, /big\.png/);
assert.equal(validateFiles([], [f('ok.png', MAX_BYTES)]), null);
assert.notEqual(validateFiles(four, [f('5.pdf'), f('6.pdf')]), null);
assert.equal(validateFiles(four, [f('5.pdf')]), null);
console.log('fileRules ok');
