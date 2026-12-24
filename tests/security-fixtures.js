const assert=require('node:assert/strict');
const {directive}=require('./csp-test-utils');
const origin='https://cardfolio-myp-widget.vercel.app';
assert.deepEqual(directive(`frame-src ${origin} https://docs.google.com; object-src 'none'`,'frame-src'),[origin,'https://docs.google.com']);
for(const wrong of [`${origin}.invalid`,`https://invalid.test/${origin}`,`${origin}:444`])assert(!directive(`frame-src ${wrong}`,'frame-src').includes(origin));
assert.throws(()=>directive('frame-src a; frame-src b','frame-src'));
assert.throws(()=>directive('x-frame-src a','frame-src'));
console.log('OK: exact CSP tokens and ambiguous directives rejected');
