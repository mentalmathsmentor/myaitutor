// Node runner for the shared suite: `node run-tests.mjs` (no installs; uses node:assert).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const M = require('./mastery.js');
const D = require('./data.js');
const E = require('./engine.js');
const defineTests = require('./tests.js');

const results = [];
const test = (name, fn) => {
  try { fn(); results.push([true, name]); }
  catch (e) { results.push([false, name, e.message]); }
};
defineTests(test, assert, M, E, D);
let fail = 0;
for (const [ok, name, msg] of results) {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '\n    ' + msg}`);
  if (!ok) fail++;
}
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
