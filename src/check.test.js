import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFindings, verifyFindings, exposure, isOpen, keywordBaseline, adfToText } from './check.js';
import { CASES, score } from './bench.js';
import { SAMPLE_CLAIMS } from './sample.js';

const claims = [
  { id: 'C1', text: 'Customer data is stored only in the EU (Frankfurt and Dublin).', source: 'DPA v3', keywords: ['region', 'eu'] },
  { id: 'C2', text: 'All data is encrypted at rest with AES-256.', source: 'Security Addendum', keywords: ['encrypt'] },
];
const change = 'Move application logs to the us-east-1 bucket to cut storage cost.';

test('parses JSON wrapped in prose or fences', () => {
  assert.equal(parseFindings('```json\n{"findings":[{"claim_id":"C1"}]}\n```').length, 1);
  assert.throws(() => parseFindings('no json here'));
  assert.throws(() => parseFindings('{broken'));
  assert.throws(() => parseFindings('{"answer":"none"}'));
  assert.equal(parseFindings([{ type: 'text', text: '{"findings":[]}' }]).length, 0);
});

test('keeps findings whose quotes exist, downgrades invented quotes, drops unknown claims', () => {
  const out = verifyFindings(
    [
      { claim_id: 'C1', verdict: 'breaks', change_quote: 'us-east-1   bucket', claim_quote: 'stored only in the EU', why: 'US region' },
      { claim_id: 'C2', verdict: 'breaks', change_quote: 'disable encryption', claim_quote: 'AES-256', why: 'made up' },
      { claim_id: 'C9', verdict: 'breaks', change_quote: 'logs', claim_quote: 'x' },
    ],
    claims,
    change,
  );
  assert.equal(out.length, 2);
  assert.equal(out[0].claimId, 'C1');
  assert.equal(out[0].verdict, 'breaks');
  assert.equal(out[1].verdict, 'unsure');
  assert.equal(isOpen(out[0]), true);
  assert.equal(isOpen(out[1]), false);
});

test('keeps the strongest verdict per claim', () => {
  const out = verifyFindings(
    [
      { claim_id: 'C1', verdict: 'at_risk', change_quote: 'logs', claim_quote: 'EU', question: 'which region?' },
      { claim_id: 'C1', verdict: 'breaks', change_quote: 'us-east-1', claim_quote: 'EU' },
    ],
    claims,
    change,
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].verdict, 'breaks');
});

test('exposure counts each customer once and takes the longest notice', () => {
  const customers = [
    { id: 'A', name: 'A', arr: 100, documents: ['DPA v3', 'Security Addendum'], noticeDays: 30 },
    { id: 'B', name: 'B', arr: 50, documents: ['DPA v3'], noticeDays: 60 },
    { id: 'C', name: 'C', arr: 70, documents: ['MSA'], noticeDays: 90 },
  ];
  const e = exposure(['C1', 'C2'], claims, customers);
  assert.deepEqual([e.count, e.arr, e.noticeDays], [2, 150, 60]);
  assert.equal(exposure([], claims, customers).count, 0);
});

test('baseline and ADF helpers', () => {
  assert.deepEqual(keywordBaseline(claims, change), []);
  assert.deepEqual(keywordBaseline(claims, 'new EU region'), ['C1']);
  const adf = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }, { type: 'text', text: ' world' }] }] };
  assert.equal(adfToText(adf), 'Hello world\n');
});

test('accepts quotes the model returns still JSON-escaped', () => {
  const text = 'Set the "region" flag\nto us-east-1';
  const out = verifyFindings([{ claim_id: 'C1', verdict: 'breaks', change_quote: 'Set the \\"region\\" flag\\nto us-east-1', claim_quote: 'stored only in the EU', why: 'x' }], claims, text);
  assert.equal(out[0].verdict, 'breaks');
});

test('benchmark: labels point at real promises, scoring counts hits, misses and false alarms', () => {
  const ids = new Set(SAMPLE_CLAIMS.map((c) => c.id));
  for (const c of CASES) for (const id of [...c.hit, ...c.ok]) assert.ok(ids.has(id), `${c.id} ${id}`);
  assert.equal(CASES.filter((c) => c.hit.length).length, 30);
  const cases = [{ id: 'a', hit: ['C01'], ok: ['C02'] }, { id: 'b', hit: [], ok: [] }, { id: 'c', hit: ['C03'], ok: [] }];
  const s = score({ a: ['C01', 'C02'], b: ['C05'], c: [] }, cases);
  assert.deepEqual([s.tp, s.fp, s.fn, s.caught, s.held], [1, 1, 1, 1, 1]);
});
