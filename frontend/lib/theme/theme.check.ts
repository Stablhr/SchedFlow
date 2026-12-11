import assert from 'node:assert/strict';
import {normalizeTheme, resolveTheme} from './theme.ts';

assert.equal(resolveTheme('dark', false), 'dark');
assert.equal(resolveTheme('light', true), 'light');
assert.equal(resolveTheme('system', true), 'dark');
assert.equal(resolveTheme('system', false), 'light');
assert.equal(resolveTheme(null, true), 'dark');
assert.equal(resolveTheme('bogus', true), 'dark');
assert.equal(resolveTheme('bogus', false), 'light');
assert.equal(normalizeTheme('bogus'), 'system');
assert.equal(normalizeTheme('dark'), 'dark');
console.log('theme.check ok');
