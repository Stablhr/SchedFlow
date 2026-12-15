import assert from 'node:assert/strict';
import {getPasswordRuleError} from './password.ts';

assert.match(getPasswordRuleError('Ab1!')!, /8 characters/);
assert.match(getPasswordRuleError('abcdefg1!')!, /uppercase/);
assert.match(getPasswordRuleError('ABCDEFG1!')!, /lowercase/);
assert.match(getPasswordRuleError('Abcdefgh!')!, /digit/);
assert.match(getPasswordRuleError('Abcdefg1')!, /special/);
assert.equal(getPasswordRuleError('Abcdefg1!'), null);
assert.equal(getPasswordRuleError('Abcdefg1 '), null); // a space counts as special, as on the backend
console.log('password ok');
