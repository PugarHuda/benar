import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReply, verifyFindings, exposure, isOpen, keywordBaseline, adfToText, regionsIn, applyRules, shipping, gateProperty, statusLabel, impact, standing, customersFromCsv, toCsv } from './check.js';
import { CASES, score } from './bench.js';
import { SAMPLE_CLAIMS } from './sample.js';

const claims = [
  { id: 'C1', text: 'Customer data is stored only in the EU (Frankfurt and Dublin).', source: 'DPA v3', keywords: ['region', 'eu'] },
  { id: 'C2', text: 'All data is encrypted at rest with AES-256.', source: 'Security Addendum', keywords: ['encrypt'] },
];
const change = 'Move application logs to the us-east-1 bucket to cut storage cost.';

test('a broken model reply throws instead of reading as "no findings"', () => {
  assert.equal(parseReply({ findings: [{ claim_id: 'C1' }] }, 'findings').length, 1);
  assert.equal(parseReply('{"findings":"[]"}', 'findings').length, 0);
  for (const bad of [undefined, null, {}, { answer: 'none' }, { findings: 'none' }, '{broken']) assert.throws(() => parseReply(bad, 'findings'));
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
  assert.equal(out[1].quotesVerified, false);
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

test('a "breaks" without real evidence still needs a person; an "at risk" without evidence does not', () => {
  const [a] = verifyFindings([{ claim_id: 'C1', verdict: 'breaks', change_quote: 'nope nope', claim_quote: 'x' }], claims, change);
  const [b] = verifyFindings([{ claim_id: 'C1', verdict: 'at_risk', change_quote: 'nope nope', claim_quote: 'x' }], claims, change);
  assert.deepEqual([a.verdict, isOpen(a), b.verdict, isOpen(b)], ['unsure', true, 'unsure', false]);
});

test('customer terms override notice days and exempt a customer from one promise', () => {
  const customers = [
    { id: 'a', name: 'A', arr: 10, noticeDays: 30, documents: ['DPA v3'], terms: { C1: { noticeDays: 60 } } },
    { id: 'b', name: 'B', arr: 5, noticeDays: 90, documents: ['DPA v3'], terms: { C1: { exempt: true } } },
  ];
  const e = exposure(['C1'], claims, customers);
  assert.deepEqual([e.count, e.arr, e.noticeDays], [1, 10, 60]);
});

test('region rule confirms the model, or leaves a note that does not block', () => {
  assert.deepEqual(regionsIn('from eu-central-1 to us-east-1, europe-west4 and eastus2; well-east-1'), ['eu-central-1', 'us-east-1', 'europe-west4', 'eastus2']);
  const ruled = [{ ...claims[0], regions: ['eu-central-1'] }];
  const confirmed = applyRules([{ claimId: 'C1', verdict: 'breaks' }], ruled, change);
  assert.deepEqual(confirmed[0].rule, ['us-east-1']);
  const [note] = applyRules([], ruled, change);
  assert.deepEqual([note.verdict, isOpen(note)], ['unsure', false]);
  assert.equal(applyRules([], ruled, 'Stay in eu-central-1').length, 0);
});

test('notice holds the gate until it is sent, then until the notice period ends', () => {
  const d = { type: 'notify', at: '2026-12-16T00:00:00.000Z', noticeDays: 90 };
  assert.deepEqual(shipping([{ decision: d }]), { waiting: true, shipAfter: '2027-03-16T00:00:00.000Z' });
  const sent = { ...d, sentAt: '2026-12-20T00:00:00.000Z' };
  assert.deepEqual(shipping([{ decision: sent }]), { waiting: false, shipAfter: '2027-03-20T00:00:00.000Z' });
  const p = gateProperty({ checkedAt: 'x', findings: [{ verdict: 'breaks', decision: sent }, { verdict: 'at_risk' }] });
  assert.deepEqual([p.open, p.impact, p.waiting, p.shipAfter], [1, 'major', undefined, '2027-03-20T00:00:00.000Z']);
  assert.equal(impact([{ verdict: 'unsure' }]), 'patch');
  const label = (findings) => statusLabel({ hash: 'h', findings }, new Date('2026-12-21'))[0];
  assert.deepEqual([statusLabel(undefined)[0], label([{ verdict: 'breaks' }]), label([{ verdict: 'breaks', decision: d }]), label([{ verdict: 'breaks', decision: sent }]), label([])], ['Not checked yet', 'Breaks a promise', 'Notice not sent', 'Not before 2027-03-20', 'Clear to ship']);
});

test('standing scores each document by promises no open work threatens', () => {
  const s = standing(claims, [{ findings: [{ claimId: 'C1', verdict: 'breaks' }] }]);
  assert.deepEqual([s.score, s.documents[0].source, s.documents[0].score], [50, 'DPA v3', 0]);
});

test('CSV: import reads quotes and terms and reports bad rows; export escapes formulas', () => {
  const { customers, errors } = customersFromCsv('Name,Annual value,Notice days,Documents,Terms\r\n"Bank, The","$1,200",60,DPA v3; Trust Center,C02=90; C13=exempt\r\nBad,abc,1,DPA v3,\r\n');
  assert.deepEqual(customers[0], { name: 'Bank, The', arr: 1200, noticeDays: 60, documents: ['DPA v3', 'Trust Center'], terms: { C02: { noticeDays: 90 }, C13: { exempt: true } } });
  assert.equal(customers.length, 1);
  assert.equal(errors.length, 1);
  assert.equal(toCsv(['a', 'b'], [['=1+1', 'x "y"']]), 'a,b\r\n\'=1+1,"x ""y"""');
});
