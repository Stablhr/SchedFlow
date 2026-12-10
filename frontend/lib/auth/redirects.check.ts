import assert from 'node:assert/strict';
import {safeNextPath} from './redirects.ts';

const o = 'http://localhost:3000';
assert.equal(
  safeNextPath('/accept-invite?token=abc', o),
  '/accept-invite?token=abc'
);
for (const bad of [
  '//evil.com',
  '/\\evil.com',
  '/%09/evil.com',
  'https://evil.com',
  'javascript:alert(1)',
  '',
  null
]) {
  assert.equal(safeNextPath(bad, o), null, String(bad));
}
console.log('redirects.check ok');
