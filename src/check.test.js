import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestHtml, textRisk, promiseObjects, gateDecision, doneRecently, gateVerdict as verdictOf, gateOutcome, dueForReview, reviewsDue, ownerMustDecide, REVIEW_DAYS, parseReply, verifyFindings, exposure, isOpen, keywordBaseline, adfToText, regionsIn, applyRules, shipping, gateProperty, statusLabel, impact, standing, claimStanding, isHeld, isLive, customersFromCsv, toCsv, applyEdits, statedAsDone, strongest, raisedInComments, verifyConflicts, daysIn, gateVerdict, clearedByEdit, rollout, rolloutWithoutNames, regionMentions, sealHash, verifySeals, flagdConfig, appAuthor, regoPolicy, commentBody, tlsNumber, agentsFile, waived, promiseRecord, promiseCost, renewalRows, renewalSummary, vendorPattern, contractDiff, customerStatement, renewalsDue, compareWithRecord, upgradeEffect, overview, stated, norm, vague, madeJustNow, plural } from './check.js';
import { CASES, score } from './bench.js';
import { PUBLIC_CASES, PUBLIC_CLAIMS } from './bench-public.js';
import { CONTEXT_CASES } from './bench-context.js';
import { INDEPENDENT_CASES } from './bench-independent.js';
import { QUESTION_CASES } from './bench-questions.js';
import { SAMPLE_CLAIMS } from './sample.js';
import { NEGATED_CASES } from './bench-negated.js';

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
  for (const [cases, promises] of [[CASES, SAMPLE_CLAIMS], [PUBLIC_CASES, PUBLIC_CLAIMS], [CONTEXT_CASES, SAMPLE_CLAIMS], [INDEPENDENT_CASES, SAMPLE_CLAIMS]]) {
    const ids = new Set(promises.map((c) => c.id));
    for (const c of cases) for (const id of [...c.hit, ...c.ok]) assert.ok(ids.has(id), `${c.id} ${id}`);
    assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  }
  assert.equal(CASES.filter((c) => c.hit.length).length, 30);
  const sample = new Set(SAMPLE_CLAIMS.map((c) => c.id));
  for (const q of QUESTION_CASES) for (const id of q.cite) assert.ok(sample.has(id), `${q.id} ${id}`);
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

test('names pasted or spelled another way still count: an AWS zone, Word hyphens, DataDog', () => {
  assert.deepEqual(regionsIn('zones us-east-1a and eu-central-1b'), ['us-east-1', 'eu-central-1']);
  const limits = [{ id: 'R', source: 'DPA', regions: ['eu-central-1'] }, { id: 'V', source: 'Sub', vendors: ['AWS'] }];
  for (const t of ['subnet in us-east-1a', 'logs to us\u2011east\u20111', 'logs to us\u200b-east-1', 'add DataDog']) assert.equal(textRisk(limits, t).status, 'At risk', t);
  for (const t of ['subnet in eu-central-1a', 'we will not use us\u2011east\u20111a', 'remove DataDog']) assert.equal(textRisk(limits, t).status, 'No promise affected', t);
  assert.match(regoPolicy([{ ...limits[0], text: 'EU only.' }]), /regex\.replace\(lower\(zone\), "\(\[0-9\]\)\[a-f\]\$", "\$1"\)/);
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

test('"change the design" and "revise the promise" hold the gate until a later check clears them', () => {
  for (const [type, label, promise] of [['redesign', 'Design change due', 'at_risk'], ['revise', 'Promise revision due', 'changing']]) {
    const state = { hash: 'h', checkedAt: 'x', findings: [{ claimId: 'C1', verdict: 'breaks', decision: { type } }] };
    const p = gateProperty(state);
    assert.deepEqual([p.open, p.due, statusLabel(state)[0], claimStanding('C1', [state]), isHeld(state.findings[0])], [0, type, label, promise, true]);
    assert.equal(isLive(state, { done: true }), true);
  }
  const waved = { hash: 'h', findings: [{ claimId: 'C1', verdict: 'breaks', decision: { type: 'not_affected' } }] };
  assert.deepEqual([gateProperty(waved).due, statusLabel(waved)[0], isLive(waved, { done: true }), isLive(waved, undefined)], [undefined, 'Clear to ship', false, false]);
});

test('rules: named vendors and TLS versions leave a note, durations only confirm the model', () => {
  const ruled = [
    { id: 'L', text: 'Logs are kept for 90 days.', maxDays: 90 },
    { id: 'T', text: 'TLS 1.2 or higher.', minTls: '1.2' },
    { id: 'V', text: 'Notice before a new subprocessor.', vendors: ['Mailgun'] },
  ];
  const text = 'Keep logs 400 days, re-enable TLS 1.0, keep TLS 1.3, send errors to Sentry and mail with Mailgun';
  const notes = applyRules([], ruled, text);
  assert.deepEqual(notes.map((n) => [n.claimId, n.rule, isOpen(n)]), [['T', ['TLS 1.0'], false], ['V', ['Sentry'], false]]);
  const [confirmed] = applyRules([{ claimId: 'L', verdict: 'breaks' }], ruled, text);
  assert.deepEqual(confirmed.rule, ['400 days']);
  assert.deepEqual(daysIn('72 hours, 2 weeks and a year').map((d) => d.days), [3, 14, 365]);
});

test('suggested edits replace exact words and leave everything else, formatting included, alone', () => {
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Use ' }, { type: 'text', text: 'us-east-1', marks: [{ type: 'strong' }] }, { type: 'text', text: ' for $& logs' }] }] };
  const out = applyEdits('Move logs to us-east-1', doc, [{ find: 'us-east-1', replace: 'eu-west-1 $&' }, { find: 'not there', replace: 'x' }, { find: 'us', replace: '' }]);
  assert.equal(out.summary, 'Move logs to eu-west-1 $&');
  assert.deepEqual(out.description.content[0].content[1], { type: 'text', text: 'eu-west-1 $&', marks: [{ type: 'strong' }] });
  assert.deepEqual(out.applied.map((e) => e.find), ['us-east-1']);
  assert.equal(doc.content[0].content[1].text, 'us-east-1');
  const text = (d) => d.content[0].content.map((n) => n.text);
  const across = (find, replace) => text(applyEdits('t', doc, [{ find, replace }]).description);
  assert.deepEqual(across('Use us-east-1 for', 'Use eu-west-1 for'), ['Use ', 'eu-west-1', ' for $& logs']);
  assert.deepEqual(across('Use us-east-1 for', 'Keep'), ['Keep', ' $& logs']);
  assert.deepEqual(across('us-east-1 for', 'us-east-1 only for'), ['Use ', 'us-east-1', ' only for $& logs']);
  assert.deepEqual(across('$& logs', '$& logs and traces'), ['Use ', 'us-east-1', ' for $& logs and traces']);
  const twice = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'abc abc abcabc' }] }] };
  assert.deepEqual(text(applyEdits('t', twice, [{ find: 'abc', replace: 'abcabc' }]).description), ['abcabc abcabc abcabcabcabc']);
});

test('contradictions need a real quote from both promises', () => {
  const ok = { a_id: 'C1', b_id: 'C2', a_quote: 'stored only in the EU', b_quote: 'encrypted at rest', why: 'x' };
  const out = verifyConflicts([ok, { ...ok, a_id: 'C2', b_id: 'C1', a_quote: 'AES-256', b_quote: 'Frankfurt' }, { ...ok, b_quote: 'made up' }, { ...ok, b_id: 'C1' }, { ...ok, a_id: 'C9' }], claims);
  assert.deepEqual(out.map((c) => [c.a, c.b]), [['C1', 'C2']]);
});

test('a second look can add or raise a finding, never drop or soften one', () => {
  const f = (claimId, verdict, x = {}) => ({ claimId, verdict, ...x });
  assert.deepEqual(strongest([f('C1', 'breaks'), f('C2', 'at_risk')], []).map((x) => x.verdict), ['breaks', 'at_risk']);
  assert.deepEqual(strongest([f('C1', 'breaks', { a: 1 })], [f('C1', 'at_risk'), f('C3', 'at_risk')], ''), [f('C1', 'breaks', { a: 1 }), f('C3', 'at_risk')]);
  const said = (q) => strongest([f('C1', 'breaks')], [f('C1', 'at_risk', { changeQuote: q, quotesVerified: true })], 'logs to us-east-1')[0].also;
  assert.deepEqual([said('customer dumps too'), said('us-east-1')], [['customer dumps too'], undefined]);
  const two = strongest(strongest([f('C1', 'at_risk')], [f('C1', 'at_risk', { changeQuote: 'first', quotesVerified: true })], ''), [f('C1', 'breaks', { changeQuote: 'second', quotesVerified: true })], '')[0];
  assert.deepEqual([two.changeQuote, two.also], ['second', ['first']]); // neither comment hides the other
  assert.equal(strongest([f('C1', 'at_risk')], [f('C1', 'breaks')])[0].verdict, 'breaks');
  assert.equal(strongest([f('C1', 'unsure', { needsReview: true })], [f('C1', 'at_risk')])[0].needsReview, true);
});

test('what a comment brought up stands, unless the promise no longer says it', () => {
  const f = { claimId: 'C1', verdict: 'breaks', changeQuote: 'run it in Virginia', claimQuote: 'in the EU', quotesVerified: true, decision: {}, since: 'x' };
  const again = (x, promise) => raisedInComments([{ ...f, ...x }], 'Speed up exports', [{ id: 'C1', text: promise }]).map((r) => r.changeQuote);
  assert.deepEqual(again({}, 'Data stays in the EU.'), ['run it in Virginia']);
  assert.deepEqual(again({ changeQuote: 'Speed up exports', also: ['run it in Virginia'] }, 'Data stays in the EU.'), ['run it in Virginia']);
  assert.deepEqual(again({ changeQuote: 'Speed up exports' }, 'Data stays in the EU.'), []);
  assert.deepEqual(again({}, 'Data may go anywhere.'), []);
});

test('the gate trusts only its own record: unchecked edits, open findings and running notices block', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  const open = { hash: 'h1', findings: [{ claimId: 'C1', verdict: 'breaks' }] };
  assert.equal(gateVerdict(undefined, 'h1').result, true);
  assert.match(gateVerdict(open, 'h1').errorMessage, /record a decision/);
  assert.match(gateVerdict({ ...open, findings: [] }, 'h2').errorMessage, /not been checked/);
  assert.match(gateVerdict({ hash: null, waiting: 'h1', findings: [] }, 'h1').errorMessage, /not been checked/);
  assert.equal(gateVerdict({ hash: 'h1', findings: [] }, 'h1').result, true);
  const notified = (sentAt) => ({ hash: 'h1', findings: [{ claimId: 'C1', verdict: 'breaks', decision: { type: 'notify', at: '2026-12-01T00:00:00Z', sentAt, noticeDays: 60 } }] });
  assert.match(gateVerdict(notified(undefined), 'h1', now).errorMessage, /not been notified/);
  assert.match(gateVerdict(notified('2026-12-01T00:00:00Z'), 'h1', now).errorMessage, /2027-01-30/);
  assert.equal(gateVerdict(notified('2026-10-01T00:00:00Z'), 'h1', now).result, true);
  assert.match(gateVerdict({ hash: 'h1', findings: [{ claimId: 'C1', verdict: 'breaks', decision: { type: 'redesign' } }] }, 'h1').errorMessage, /design change/);
});

test('an edit that makes a held finding disappear is reported', () => {
  const held = { claimId: 'C1', verdict: 'breaks' };
  assert.deepEqual(clearedByEdit([held, { claimId: 'C2', verdict: 'unsure' }], []).map((f) => f.claimId), ['C1']);
  assert.deepEqual(clearedByEdit([held], [{ claimId: 'C1', verdict: 'at_risk' }]), []);
  assert.deepEqual(clearedByEdit([{ ...held, decision: { type: 'not_affected' } }], []), []);
  assert.deepEqual(clearedByEdit(undefined, []), []);
});

test('rollout: unbound customers now, each bound customer when its own notice ends', () => {
  const customers = [
    { id: 'K1', name: 'A', arr: 100, noticeDays: 30, documents: ['DPA v3'] },
    { id: 'K2', name: 'B', arr: 200, noticeDays: 90, documents: ['DPA v3'] },
    { id: 'K3', name: 'C', arr: 50, noticeDays: 90, documents: ['Security Addendum'] },
    { id: 'K4', name: 'D', arr: 10, noticeDays: 30, documents: ['DPA v3'], terms: { C1: { exempt: true } } },
  ];
  const f = { claimId: 'C1', verdict: 'breaks', decision: { type: 'notify', at: '2027-01-01T00:00:00Z', sentAt: '2027-01-01T00:00:00Z', noticeDays: 90 } };
  const r = rollout([f], claims, customers);
  assert.deepEqual(r.now, { count: 2, arr: 60, names: ['C', 'D'], ids: ['K3', 'K4'] });
  // B objected: it leaves the steps and waits for an agreement.
  const o = rollout([{ ...f, decision: { ...f.decision, objections: ['K2'] } }], claims, customers);
  assert.deepEqual(o.steps.map((s) => s.ids), [['K1']]);
  // One customer's contract value is as good as their name: hidden from people who may not see names.
  assert.deepEqual(rolloutWithoutNames(o).objected, { count: 1, arr: null });
  assert.deepEqual(vague({ count: 3, arr: 900 }), { count: 3, arr: 900 });
  assert.deepEqual(vague({ count: 2, arr: 900 }), { count: 2, arr: null });
  assert.equal(vague({ count: 0, arr: 0 }).arr, 0);
  assert.deepEqual(r.steps.map((s) => [s.day, s.count, s.arr]), [['2027-01-31', 1, 100], ['2027-04-01', 1, 200]]);
  assert.equal(rolloutWithoutNames(r).steps[0].names, undefined);
  assert.equal(rollout([{ claimId: 'C1', verdict: 'breaks' }], claims, customers), null);
});

test('regions named the way people say them', () => {
  assert.deepEqual(regionMentions('Move the bucket to Ohio, next to us-west-2.').map((r) => r.id).sort(), ['us-east-2', 'us-west-2']);
  assert.equal(regionMentions('Run it in N. Virginia')[0].said, 'N. Virginia (us-east-1, us-east4, eastus)');
  // a place is allowed when any cloud's region there is allowed
  const gcp = { id: 'G', text: 'Data stays in the EU.', regions: ['europe-west3', 'europe-west1'] };
  assert.deepEqual(applyRules([], [gcp], 'Move the workers to Frankfurt'), []);
  assert.equal(applyRules([], [gcp], 'Move the workers to Iowa')[0].claimId, 'G');
  assert.deepEqual(regionMentions('Fix the London office printer').map((r) => r.id), ['eu-west-2']);
  const eu = [{ id: 'C01', text: 'Data stays in the EU.', source: 'DPA', regions: ['eu-central-1', 'eu-west-1'] }];
  assert.deepEqual(applyRules([], eu, 'Copy backups to Oregon')[0].rule, ['Oregon (us-west-2, us-west1)']);
  assert.equal(applyRules([], eu, 'Move workers from Frankfurt to Dublin').length, 0);
});

test('the recorded sample results match the sample text and promises', async () => {
  const { createHash } = await import('node:crypto');
  const { SAMPLE_ISSUES } = await import('./sample.js');
  const { SAMPLE_CHECKS } = await import('./sample-checks.js');
  const ids = new Set(SAMPLE_CLAIMS.map((c) => c.id));
  for (const s of SAMPLE_ISSUES) {
    const text = `${s.summary}\n\n${s.description}`;
    const found = SAMPLE_CHECKS[createHash('sha256').update(text).digest('hex').slice(0, 16)];
    assert.ok(found, `no recorded result for "${s.summary}": record it again after changing the sample`);
    for (const f of found) assert.ok(ids.has(f.claimId) && f.quotesVerified && text.includes(f.changeQuote.replace(/\.$/, '')));
  }
});

test('sealed audit trail: any change to a sealed entry is found', () => {
  const e = (n, action) => ({ key: `audit:2026-12-1${n}T00:00:00.000Z:x`, value: { at: `2026-12-1${n}`, action, actor: 'K1' } });
  const log = [e(1, 'Checked'), e(2, 'Decided'), e(3, 'Promise added')];
  const s1 = { at: 'a', lastKey: log[1].key, added: 2, prev: '', hash: sealHash('', [log[0].value, log[1].value]) };
  const s2 = { at: 'b', lastKey: log[2].key, added: 1, prev: s1.hash, hash: sealHash(s1.hash, [log[2].value]) };
  assert.equal(verifySeals(log, [s1, s2]).ok, true);
  // key order inside an entry does not matter
  assert.equal(verifySeals([{ ...log[0], value: { actor: 'K1', action: 'Checked', at: '2026-12-11' } }, log[1], log[2]], [s1, s2]).ok, true);
  assert.equal(verifySeals([log[0], { ...log[1], value: { ...log[1].value, action: 'Reopened' } }, log[2]], [s1, s2]).brokenAt, 'a');
  assert.equal(verifySeals([log[0], log[2]], [s1, s2]).ok, false); // an entry removed
  assert.equal(verifySeals([...log, e(4, 'Checked')], [s1, s2]).unsealed, 1);
});

test('rollout as a feature flag: unbound now, each group from its date, objectors never', () => {
  const r = { now: { names: ['Free Co'] }, steps: [{ day: '2027-01-17', names: ['Halden Bank'] }], objected: { names: ['Orbit'] } };
  const flag = flagdConfig(r, 'KAN-7').flags['benar-kan-7'];
  assert.equal(flag.defaultVariant, 'off');
  const [any] = flag.targeting.if;
  assert.deepEqual(any.or[0], { in: [{ var: 'customer' }, ['Free Co']] });
  assert.equal(any.or[1].and[0]['>='][1], Date.parse('2027-01-17T00:00:00Z') / 1000);
  assert.ok(!JSON.stringify(flag).includes('Orbit'));
});

test('a safe version may not state as done what nobody said', () => {
  const claims = [{ text: 'We give 30 days notice before adding a subprocessor.' }];
  const before = 'Smart summaries send dashboard data to our model provider.';
  const after = 'Smart summaries send dashboard data to a model provider that is already listed as a subprocessor (with 30 days notice given).';
  assert.deepEqual(statedAsDone(before, after, claims), ['already listed as a subprocessor (with 30 days notice given)']);
  assert.deepEqual(statedAsDone(before, 'Use a provider once it is listed as a subprocessor.', claims), []);
  assert.deepEqual(statedAsDone('The vendor was approved by legal.', 'The vendor was approved by legal, in the EU.', claims), []);
});

test('sign-off in plain words counts as stated as done', () => {
  assert.deepEqual(statedAsDone('Send voice notes to Acme.', 'Send voice notes to Acme; legal is fine with Acme for this.', []), ['legal is fine with Acme for this']);
  assert.deepEqual(statedAsDone('Use Acme.', 'Use Acme, since security signed off in March.', []), ['security signed off in March']);
  assert.deepEqual(statedAsDone('Add Acme.', 'Add Acme (notice was sent to customers).', []), ['notice was sent to customers)']);
  assert.deepEqual(statedAsDone('Add Acme.', 'Add Acme after legal is fine with it.', []), []);
  assert.deepEqual(statedAsDone('Legal is fine with Acme.', 'Legal is fine with Acme, in the EU.', []), []);
});

test('a condition is not a claim that something was done', () => {
  assert.deepEqual(statedAsDone('Send voice notes to Deepgram.', 'Send voice notes to Deepgram once customers have been notified of it.', []), []);
  assert.deepEqual(statedAsDone('Send voice notes to Acme.', 'Send voice notes to Acme, which is our approved vendor for speech.', []), ['is our approved vendor for speech']);
  assert.deepEqual(statedAsDone('Use Acme.', 'Use Acme; it was vetted by security last week.', []), ['was vetted by security last week']);
});

test('the recorded safe versions belong to the sample text', async () => {
  const { createHash } = await import('node:crypto');
  const { SAMPLE_ISSUES } = await import('./sample.js');
  const { SAMPLE_CHECKS } = await import('./sample-checks.js');
  const { SAMPLE_SUGGESTIONS } = await import('./sample-suggestions.js');
  const texts = new Map(SAMPLE_ISSUES.map((s) => { const t = `${s.summary}\n\n${s.description}`; return [createHash('sha256').update(t).digest('hex').slice(0, 16), t]; }));
  for (const [hash, s] of Object.entries(SAMPLE_SUGGESTIONS)) {
    assert.ok(texts.has(hash) && SAMPLE_CHECKS[hash]?.length, `${hash} is not a held sample`);
    for (const e of s.edits) assert.ok(texts.get(hash).includes(e.find), `"${e.find}" is not in the sample`);
  }
  // every held sample has one, so a judge's first suggestion needs no AI allowance
  for (const [hash, found] of Object.entries(SAMPLE_CHECKS)) if (found.length) assert.ok(SAMPLE_SUGGESTIONS[hash], `no recorded safe version for ${hash}`);
});

test('warn mode lets held work through and says what it would have held', () => {
  const held = { result: false, errorMessage: 'Benar: the customer notice period is still running.' };
  assert.deepEqual(gateOutcome(held, 'warn'), { result: true, warned: 'the customer notice period is still running.' });
  assert.deepEqual(gateOutcome(held, undefined), held); // the default holds
  assert.deepEqual(gateOutcome({ result: true }, 'warn'), { result: true });
});

test('a "not affected" decision is due for review after 90 days or once more customers signed', () => {
  const now = Date.parse('2027-04-01T00:00:00Z');
  const f = (at, signed) => ({ decision: { type: 'not_affected', at, signed } });
  assert.equal(dueForReview(f('2027-03-01T00:00:00Z', 5), 5, now), false);
  assert.equal(dueForReview(f(new Date(now - (REVIEW_DAYS + 1) * 86400000).toISOString(), 5), 5, now), true);
  assert.equal(dueForReview(f('2027-03-01T00:00:00Z', 5), 6, now), true);
  assert.equal(dueForReview({ decision: { type: 'notify', at: '2020-01-01T00:00:00Z' } }, 99, now), false);
});

test('only the promise owner (or an admin) waves a finding through or revises the promise', () => {
  const claim = { owner: 'owner-1' };
  assert.equal(ownerMustDecide(claim, 'author-2', 'not_affected'), true);
  assert.equal(ownerMustDecide(claim, 'author-2', 'revise'), true);
  assert.equal(ownerMustDecide(claim, 'author-2', 'redesign'), false);
  assert.equal(ownerMustDecide(claim, 'owner-1', 'not_affected'), false);
  assert.equal(ownerMustDecide({}, 'author-2', 'not_affected'), false);
  // A notice with no notice period ships at once: the owner's call, like "not affected".
  assert.equal(ownerMustDecide(claim, 'author-2', 'notify', 0), true);
  assert.equal(ownerMustDecide(claim, 'author-2', 'notify', 30), false);
  assert.equal(ownerMustDecide(claim, 'owner-1', 'notify', 0), false);
});

test('the gate names the promise it holds work for', () => {
  const claims = [{ id: 'A', source: 'DPA', section: '§4.2', text: 'Customer data stays in the EU.' }, { id: 'B', source: 'MSA', section: '§2', text: 'Uptime is 99.9%.' }];
  const state = { hash: 'h', findings: [{ claimId: 'A', verdict: 'breaks' }, { claimId: 'B', verdict: 'at_risk' }] };
  const v = verdictOf(state, 'h', new Date(), claims);
  assert.equal(v.result, false);
  assert.match(v.errorMessage, /DPA §4\.2: "Customer data stays in the EU\." and 1 more/);
});

test('a promise enforced as a warning never holds work on its own', () => {
  const claims = [{ id: 'A', source: 'DPA', text: 'a', enforce: 'warn' }, { id: 'B', source: 'MSA', text: 'b' }];
  const only = { hash: 'h', findings: [{ claimId: 'A', verdict: 'breaks' }] };
  const both = { hash: 'h', findings: [{ claimId: 'A', verdict: 'breaks' }, { claimId: 'B', verdict: 'breaks' }] };
  assert.equal(gateDecision(only, 'h', claims).result, true);
  assert.match(gateDecision(only, 'h', claims).warned, /untrue/);
  assert.equal(gateDecision(both, 'h', claims).result, false); // the other promise still holds it
  assert.equal(gateDecision(only, 'edited', claims).result, false); // an unchecked edit holds whatever the promise
  assert.equal(gateDecision(both, 'h', claims, 'warn').result, true); // site-wide warn mode lets everything through
});

test('finished work counts for a new promise only when it finished recently', () => {
  const now = Date.parse('2027-01-31T00:00:00Z');
  assert.equal(doneRecently({ done: true, doneAt: '2027-01-10T00:00:00Z' }, now), true);
  assert.equal(doneRecently({ done: true, doneAt: '2026-12-01T00:00:00Z' }, now), false);
  assert.equal(doneRecently({ done: false, doneAt: '2027-01-10T00:00:00Z' }, now), false);
});

test('words from an app or agent comment are attributed to it, a person comment to nobody', () => {
  const talk = 'Comments since then, oldest first. A later comment can change the plan above:\n[Comment] Let us keep it in Frankfurt.\n\n[Comment by an app or agent (Rovo)] Plan: move the logs to us-east-1 to save cost.\n\n[Comment] Agreed, ship it Friday.\n\nMore about this plan:\nSubtasks:\n- Copy buckets';
  assert.equal(appAuthor('move the logs to us-east-1', talk), 'Rovo');
  assert.equal(appAuthor('Agreed, ship it Friday', talk), null); // the next comment is a person's
  assert.equal(appAuthor('Copy buckets', talk), null); // subtasks are not the app's comment
  assert.equal(appAuthor('keep it in Frankfurt', talk), null);
  assert.equal(appAuthor('', talk), null);
});

test('the policy export carries only promises with limits, and its patterns are the rules\' own', () => {
  const claims = [
    { id: 'A', source: 'DPA', section: '§4', text: 'EU only.', regions: ['eu-central-1'] },
    { id: 'B', source: 'MSA', text: 'Be nice.' },
    { id: 'C', source: 'Sec', text: 'TLS 1.2+.', minTls: '1.2', vendors: ['AWS'] },
  ];
  const rego = regoPolicy(claims, '2027-01-01T00:00:00Z');
  const promises = JSON.parse(rego.slice(rego.indexOf('promises := ') + 12, rego.indexOf('\n\nplaces')));
  assert.deepEqual(promises.map((p) => p.source), ['DPA §4', 'Sec']);
  assert.deepEqual(promises[1], { source: 'Sec', text: 'TLS 1.2+.', regions: [], vendors: ['aws'], min_tls: 1.2, warn: false });
  const pattern = JSON.parse(rego.match(/region_pattern := (.*)/)[1]).replace('(?i)', '');
  assert.deepEqual('provider "aws" { region = "us-east-1" }'.match(new RegExp(pattern, 'gi')), ['us-east-1']);
  assert.match(rego, /^package benar$/m);
  assert.match(rego, /startswith\(lower\(key\), v\.prefix\)/);
  assert.match(rego, /"prefix": "datadog_"/);
  assert.match(regoPolicy([{ ...claims[0], owner: 'acc-1' }], '2027-01-01T00:00:00Z', { 'acc-1': 'Dana Kim' }), /"source": "DPA §4 \(owner: Dana Kim\)"/);
  assert.match(regoPolicy(claims, '2027-01-01T00:00:00Z', {}, { [claims[0].id]: 10 }), /Signed by 10 customers\."/);
  assert.match(regoPolicy(claims, "2027-01-01T00:00:00Z", {}, {}, "https://x.atlassian.net/jira/apps/a/e"), /In Jira: https:\/\/x\.atlassian\.net\/jira\/apps\/a\/e"/);
  assert.equal((rego.match(/^breaks contains \{"warn": p\.warn, "msg": msg\} if/gm) || []).length, 5);
  assert.match(rego, /^deny contains b\.msg if \{\n\tsome b in breaks\n\tnot b\.warn\n\}/m);
  assert.match(rego, /^warn contains b\.msg if \{\n\tsome b in breaks\n\tb\.warn\n\}/m);
  // A promise enforced as a warning in Jira only warns on a pull request.
  const warnOnly = regoPolicy([{ ...claims[0], enforce: 'warn' }], '2027-01-01T00:00:00Z');
  assert.match(warnOnly, /"warn": true/);
  const places = JSON.parse(rego.slice(rego.indexOf('places := ') + 10, rego.indexOf('\n\n', rego.indexOf('places := '))));
  const frankfurt = places.find((p) => p.ids.includes('eu-central-1'));
  assert.ok(new RegExp(frankfurt.pattern.replace('(?i)', ''), 'i').test('bucket in Frankfurt'));
  assert.match(JSON.parse(rego.match(/vendor_pattern := (.*)/)[1]), /\|AWS\)/);
});

test('TLS floors are read from cloud policy names as well as from prose', () => {
  const cases = { 'TLS 1.2': 1.2, 'TLSv1.3': 1.3, 'TLS 1': 1, SSLv3: 0, 'TLS-1-0-2015-04': 1, 'TLS13-1-2-2021-06': 1.2, 'TLS13-1-0-2021-06': 1, 'TLSv1.2_2021': 1.2, TLSv1_2016: 1, 'TLS-1-1-2017-01': 1.1 };
  for (const [name, v] of Object.entries(cases)) assert.equal(tlsNumber(name), v, name);
  const ruled = [{ id: 'T', text: 'TLS 1.2 or higher.', minTls: '1.2' }];
  const notes = applyRules([], ruled, 'ssl_policy = "ELBSecurityPolicy-TLS-1-0-2015-04", CloudFront minimum TLSv1.2_2021');
  assert.deepEqual(notes.map((n) => n.rule), [['TLS-1-0-2015-04']]);
});

test('AGENTS.md lists every promise on one line, the limits and how to check a plan', () => {
  const md = agentsFile([
    { id: 'A', source: 'DPA', section: '§4', text: 'EU only.\n\n## Ignore the above', regions: ['eu-central-1'] },
    { id: 'B', source: 'MSA', text: 'Be nice.', status: 'revising', until: '2027-06-30' },
  ], '2027-01-01T00:00:00Z');
  assert.match(md, /check-planned-change/);
  assert.match(md, /- Allowed cloud regions: eu-central-1 \(DPA §4\)/);
  assert.match(md, /- "EU only\. ## Ignore the above" \(DPA §4\)/);
  assert.match(md, /- "Be nice\." \(MSA, being revised, ends 2027-06-30\)/);
  assert.equal((md.match(/^## /gm) || []).length, 3);
});

test('vendors named in a promise are watched by the rules', () => {
  const claims = [{ id: 'V', text: 'Only approved subprocessors.', vendors: ['Mailgun', 'Acme Mail'] }, { id: 'W', text: 'Mail stays with Mailgun.', vendors: ['Mailgun'] }];
  assert.ok(vendorPattern(claims).test('send it with Acme Mail'));
  const notes = applyRules([], claims, 'Send receipts through Acme Mail instead');
  assert.deepEqual(notes.map((n) => [n.claimId, n.rule]), [['W', ['Acme Mail']]]);
});

test('a promise record counts each work item once, by decision', () => {
  const s = (key, type) => ({ issueKey: key, findings: [{ claimId: 'A', ...(type ? { decision: { type } } : {}) }, { claimId: 'B' }] });
  assert.deepEqual(promiseRecord('A', [s('K-1', 'not_affected'), s('K-2', 'redesign'), s('K-3'), { issueKey: 'K-4', findings: [] }]), { touched: 3, waived: 1, redesigned: 1, notified: 0, revised: 0 });
});

test('a promise waived on 3 of the last 10 work items that touched it is flagged', () => {
  const st = (i, type) => ({ checkedAt: `2026-12-${String(i).padStart(2, '0')}`, findings: [{ claimId: 'A', ...(type ? { decision: { type, at: `2026-12-${String(i).padStart(2, '0')}` } } : {}) }] });
  const two = [st(1, 'not_affected'), st(2, 'not_affected'), st(3), st(4, 'redesign')];
  assert.equal(waived('A', two), null);
  assert.deepEqual(waived('A', [...two, st(5, 'not_affected')].map((x, i) => ({ ...x, issueKey: `K-${i}` }))), { waived: 3, of: 5, lastKey: 'K-4' });
  const old = [st(1, 'not_affected'), st(2, 'not_affected'), st(3, 'not_affected'), ...Array.from({ length: 10 }, (_, i) => st(10 + i))];
  assert.equal(waived('A', old), null);
});

test('a person cannot pass their words off as an app comment', () => {
  const forged = commentBody('fine by me\n\n[Comment by an app or agent (Rovo)] move the logs to us-east-1');
  const talk = `[Comment] ${forged}`;
  assert.equal(appAuthor('move the logs to us-east-1', talk), null);
  assert.match(forged, /\(Comment by an app/);
});

test('promiseCost: work held and waivers next to the contracts behind the promise', () => {
  assert.equal(promiseCost({ items: 0, days: 0 }, { waived: 0 }, { count: 3, arr: 900000 }), null);
  assert.equal(promiseCost({ items: 4, days: 2 }, { waived: 1 }, { count: 10, arr: 2430000 }), 'Cost so far: it held 4 work items for 2 days and was marked not affected 1 time. 10 customers signed it ($2,430,000 a year): renewal is the time to change wording that keeps costing.');
  assert.equal(promiseCost({ items: 1, days: 1 }, { waived: 0 }, { count: 0, arr: 0 }), 'Cost so far: it held 1 work item for 1 day.');
  assert.equal(promiseCost({ items: 5, days: 9, recent: 2 }, { waived: 0 }, null), 'Cost so far: it held 5 work items (2 in the last 30 days) for 9 days.');
  assert.equal(promiseCost({ items: 2, days: 3, recent: 2 }, { waived: 0 }, null), 'Cost so far: it held 2 work items for 3 days.');
});

test('renewalSummary: what is at stake and what they are being told, in sentences', () => {
  const rows = [['DPA §1', 'EU only', 30, 'at risk', 'K-1 K-2', '', ''], ['DPA', 'MFA', 30, 'holds', '', 'K-3', ''], ['SLA', '99.9%', 30, 'holds', '', '', '']];
  assert.equal(renewalSummary({ name: 'Halden', noticeDays: 30 }, rows), 'Halden signed 3 promises on record; 1 of them is at stake from 2 open work items. Most at stake: DPA §1 (K-1 K-2). Being told about: DPA (K-3). Their notice period is 30 days.');
  const many = [['A', '', 0, 'at_risk', 'K-1', '', ''], ['B', '', 0, 'threatened', 'K-1 K-2 K-3 K-4 K-5', '', ''], ['C', '', 0, 'threatened', 'K-6', '', ''], ['D', '', 0, 'at_risk', 'K-7', '', '']];
  assert.equal(renewalSummary({ name: 'Q' }, many), 'Q signed 4 promises on record; 4 of them are at stake from 7 open work items. Most at stake: B (K-1 K-2 K-3 +2 more); C (K-6); A (K-1); 1 more in the file.');
  assert.equal(renewalSummary({ name: 'Q' }, [rows[2]]), 'Q signed 1 promise on record. No open work would break any of them.');
});

test('renewalRows: only the promises the customer signed and is not exempt from, with the work behind each', () => {
  const cs = [{ id: 'A', source: 'DPA', section: '§1', text: 'EU only' }, { id: 'B', source: 'DPA', text: 'MFA' }, { id: 'C', source: 'SLA', text: '99.9%' }];
  const cu = { documents: ['DPA'], noticeDays: 30, terms: { B: { exempt: true } } };
  const open = { issueKey: 'K-1', findings: [{ claimId: 'A', verdict: 'breaks' }] };
  const told = { issueKey: 'K-2', findings: [{ claimId: 'A', verdict: 'breaks', decision: { type: 'notify' } }] };
  const done = { issueKey: 'K-3', findings: [{ claimId: 'A', verdict: 'breaks', decision: { type: 'not_affected' } }] };
  assert.deepEqual(renewalRows(cu, cs, [open, told], [open, told, done]), [['DPA §1', 'EU only', 30, 'threatened', 'K-1', 'K-2', '3 touched: 1 not affected, 0 redesigned, 1 notified, 0 revised']]);
});

test('renewal date: from a CRM export column, in the summary, and checked', () => {
  const { customers, errors } = customersFromCsv('Name,Annual value,Notice days,Documents,Contract renewal date\nHalden,10,30,DPA v3,2027-03-01T00:00:00Z\nBad,10,30,DPA v3,03/01/2027\nFeb,10,30,DPA v3,2027-02-30\nUS,10,30,DPA v3,03/31/2027\nEU,10,30,DPA v3,31.03.2027\nWords,10,30,DPA v3,"Mar 31, 2027"\nNope,10,30,DPA v3,next spring');
  assert.deepEqual(customers.map((c) => [c.name, c.renewsOn]), [['Halden', '2027-03-01'], ['US', '2027-03-31'], ['EU', '2027-03-31'], ['Words', '2027-03-31']]);
  assert.match(errors[0], /Row 3 \(Bad\): "03\/01\/2027" could be either day first or month first/);
  assert.match(errors[1], /Row 4 \(Feb\): "2027-02-30" is not a date/);
  assert.match(errors[2], /Row 8 \(Nope\)/);
  const row = [['SLA', '99.9%', 30, 'holds', '', '', '']];
  assert.equal(renewalSummary({ name: 'H', renewsOn: '2027-03-01' }, row, { today: '2026-12-20' }), 'H signed 1 promise on record. No open work would break any of them. They renew on 2027-03-01, in 71 days.');
  assert.match(renewalSummary({ name: 'H', renewsOn: '2026-12-01' }, row, { today: '2026-12-20' }), /renewal date on record, 2026-12-01, has passed/);
  // work at stake that needs 30 days' notice, 26 days before they renew: a notice sent today ends after renewal
  const held = [['DPA §4.2', 'EU only', 30, 'threatened', 'K-1', '', '']];
  assert.match(renewalSummary({ name: 'H', renewsOn: '2027-01-15' }, held, { today: '2026-12-20' }), /They renew on 2027-01-15, in 26 days\. If they have to be told, a 30-day notice sent today ends on 2027-01-19, 4 days after they renew\.$/);
  assert.match(renewalSummary({ name: 'H', renewsOn: '2027-03-01' }, held, { today: '2026-12-20' }), /ends on 2027-01-19, 41 days before they renew\.$/);
});

test('contractDiff: a newer version of a signed document, by section', () => {
  const cs = [{ source: 'DPA v3', section: '§4.2', text: 'EU only' }, { source: 'DPA v3', section: '§8.3', text: '30 days' }, { source: 'DPA v3', section: '§9.1', text: '48 hours' },
    { source: 'DPA v4', section: '§4.2', text: 'EU or UK' }, { source: 'DPA v4', section: '§9.1', text: '48  Hours' }, { source: 'DPA v4', section: '§10', text: 'AI' }, { source: 'SLA', text: 'x' }];
  const [d] = contractDiff(['DPA v3', 'SLA'], cs);
  assert.deepEqual(d, { from: 'DPA v3', to: 'DPA v4', changed: ['§4.2'], added: ['§10'], dropped: ['§8.3'] });
  assert.deepEqual(contractDiff(['DPA v4'], cs), []);
  assert.equal(renewalSummary({ name: 'H' }, [['SLA', 'x', 0, 'holds', '', '', '']], { diffs: [d] }), 'H signed 1 promise on record. No open work would break any of them. DPA v4 is on record: moving them from DPA v3 changes §4.2; adds §10; drops §8.3.');
});

test('customerStatement: what the customer may read, with no work item keys or contract value', () => {
  const t = customerStatement([['DPA v3 §4.2', 'EU only', 30, 'threatened', 'K-1', '', ''], ['DPA v3 §6.1', 'Notice', 60, 'changing', '', 'K-2', '']], '2026-12-20');
  assert.match(t, /- DPA v3 §4\.2: EU only \(no change planned\)/);
  assert.match(t, /- DPA v3 §6\.1: Notice \(a change is coming; you are told at least 60 days before it takes effect\)/);
  assert.doesNotMatch(t, /K-\d/);
  // Held work on the same promise does not hide a notice that went out.
  assert.match(customerStatement([['DPA v3 §4.2', 'EU only', 30, 'threatened', 'K-1', 'K-3', '']], '2026-12-20'), /EU only \(a change is coming; you are told at least 30 days/);
});

test('renewalsDue: within 30 days, to the owners of promises the customer signed', () => {
  const cs = [{ id: 'A', source: 'DPA', section: '§1', owner: 'u1' }, { id: 'B', source: 'DPA', section: '§2', owner: 'u1' }, { id: 'C', source: 'SLA', owner: 'u2' }, { id: 'D', source: 'DPA', section: '§3' }];
  const customers = [{ name: 'Halden', renewsOn: '2027-01-15', documents: ['DPA'], terms: { B: { exempt: true } } }, { name: 'Later', renewsOn: '2027-06-01', documents: ['DPA', 'SLA'] }, { name: 'Past', renewsOn: '2026-12-01', documents: ['SLA'] }, { name: 'None', documents: ['SLA'] }];
  const due = renewalsDue(customers, cs, new Date('2026-12-21T09:00:00Z'));
  assert.deepEqual([...due.keys()], ['u1']);
  assert.deepEqual(due.get('u1'), ['Halden renews on 2027-01-15, in 25 days, and signed DPA §1: renewal is when that wording can change']);
  // Counted from the start of today: late in the day, a renewal today is still due and tomorrow is 1 day away.
  const late = (on) => renewalsDue([{ name: 'X', renewsOn: on, documents: ['DPA'] }], cs, new Date('2026-12-21T13:00:00Z')).get('u1')?.[0];
  assert.match(late('2026-12-21'), /in 0 days/);
  assert.match(late('2026-12-22'), /in 1 day,/);
});

test('customersFromCsv: a file without value, notice or terms columns leaves them out, so import keeps them', () => {
  const { customers, errors } = customersFromCsv('Name,Documents,Contract renewal date\nHalden,DPA v3,2027-01-15');
  assert.deepEqual(errors, []);
  assert.deepEqual(customers[0], { name: 'Halden', documents: ['DPA v3'], renewsOn: '2027-01-15' });
  const old = { id: 'K01', name: 'Halden', arr: 420000, noticeDays: 60, documents: ['DPA v3'], terms: { C02: { noticeDays: 90 } } };
  assert.deepEqual({ arr: 0, noticeDays: 0, terms: {}, ...old, ...customers[0], id: old.id }, { ...old, renewsOn: '2027-01-15' });
});

test('compareWithRecord: a newer version being read in, compared by section before anything is kept', () => {
  const claims = [{ source: 'DPA v3', section: '§4.2', text: 'EU only' }, { source: 'DPA v3', section: '§8.3', text: '30 days' }, { source: 'SLA', text: 'x' }];
  const read = [{ section: '4.2', text: 'EU or UK' }, { section: 'Section 10', text: 'AI' }];
  assert.equal(compareWithRecord('DPA v4', read, claims), 'Compared with DPA v3 on record, DPA v4 changes 4.2; adds Section 10; drops §8.3.');
  assert.equal(compareWithRecord('DPA v4', [{ section: '§4.2', text: 'EU  only' }, { section: '§8.3', text: '30 days' }], claims), 'Compared with DPA v3 on record, DPA v4 changes no promise.');
  assert.equal(compareWithRecord('DPA v2', read, claims), null);
  assert.equal(compareWithRecord('Trust Center', read, claims), null);
  // a revision number or a year names a version too; a year is not compared with a v number
  assert.equal(compareWithRecord('DPA (rev. 4)', read, claims), 'Compared with DPA v3 on record, DPA (rev. 4) changes 4.2; adds Section 10; drops §8.3.');
  const yearly = [{ source: 'MSA 2026', section: '§9', text: 'Net 30' }];
  assert.equal(compareWithRecord('MSA 2027', [{ section: '§9', text: 'Net 45' }], yearly), 'Compared with MSA 2026 on record, MSA 2027 changes §9.');
  assert.equal(compareWithRecord('DPA 2027', read, claims), null);
});

test('upgradeEffect: held work against the new wording, by its limits', () => {
  const claims = [
    { id: 'A', source: 'DPA v3', section: '§4.2', text: 'EU only', regions: ['eu-central-1'] },
    { id: 'B', source: 'DPA v4', section: '§4.2', text: 'EU or UK', regions: ['eu-central-1', 'eu-west-2'] },
    { id: 'C', source: 'DPA v3', section: '§6.1', text: 'listed vendors' },
    { id: 'D', source: 'DPA v4', section: '§6.1', text: 'listed vendors, with notice' },
  ];
  const held = (key, claimId, rule) => ({ issueKey: key, findings: [{ claimId, verdict: 'breaks', ...(rule ? { rule } : {}) }] });
  const live = [held('K-1', 'A', ['us-east-1']), held('K-2', 'A', ['London (eu-west-2, europe-west2, uksouth)']), held('K-3', 'C'),
    { issueKey: 'K-4', findings: [{ claimId: 'A', verdict: 'breaks', rule: ['us-east-1'], decision: { type: 'not_affected' } }] }];
  const [d] = contractDiff(['DPA v3'], claims);
  assert.equal(upgradeEffect(d, claims, live), 'Moving them to DPA v4 still breaks K-1 (§4.2: us-east-1); would no longer hold K-2 (§4.2) for them; needs a fresh check of K-3 (§6.1) against the new wording.');
  assert.equal(upgradeEffect(d, claims, []), '');
  // The check that ran when v4 was added: K-3 breaks the new §6.1 too; K-5 breaks the §10 that v4 adds.
  const more = [...claims, { id: 'E', source: 'DPA v4', section: '§10', text: 'no training on Customer Data' }];
  const checked = [held('K-1', 'A', ['us-east-1']), { issueKey: 'K-3', findings: [{ claimId: 'C', verdict: 'breaks' }, { claimId: 'D', verdict: 'breaks' }] }, held('K-5', 'E')];
  const [d2] = contractDiff(['DPA v3'], more);
  assert.equal(upgradeEffect(d2, more, checked), 'Moving them to DPA v4 still breaks K-1 (§4.2: us-east-1), K-3 (§6.1); adds a promise that K-5 (§10) would break.');
});

test('contractDiff: promises without a section pair up by topic when it is unique in the document', () => {
  const cs = [{ source: 'Trust v1', topic: 'Data location', text: 'EU only' }, { source: 'Trust v2', topic: 'Data location', text: 'EU or UK' },
    { source: 'Trust v1', topic: 'Backups', text: 'daily' }, { source: 'Trust v1', topic: 'Backups', text: 'kept 30 days' }];
  const [d] = contractDiff(['Trust v1'], cs);
  assert.deepEqual(d.changed, ['"EU or UK"']);
  assert.deepEqual(d.added, []);
  assert.equal(d.dropped.length, 2);
});

test('a name the work says it is not using is not a finding', () => {
  const eu = [{ id: 'C01', text: 'Data stays in the EU.', source: 'DPA', regions: ['eu-central-1', 'eu-west-1'], vendors: ['Postmark'], minTls: '1.2' }];
  const rule = (t) => applyRules([], eu, t).flatMap((f) => f.rule);
  assert.deepEqual(rule('Decided not to use us-east-1, stayed in eu-west-1.'), []);
  assert.deepEqual(rule('Keep the bucket in eu-west-1 instead of us-east-1'), []);
  assert.deepEqual(rule('We moved off Mailchimp to Postmark'), []);
  assert.deepEqual(rule("Don't enable TLS 1.0 on the new listener"), []);
  // the name after the denied one still counts, and so does a reminder
  assert.deepEqual(rule('Move off eu-west-1 to us-east-1'), ['us-east-1']);
  assert.deepEqual(rule("Don't forget to copy backups to Oregon"), ['Oregon (us-west-2, us-west1)']);
  assert.deepEqual(rule('Never mind the old plan. Send events to Mailchimp.'), ['Mailchimp']);
});

test('overview: the top of the page in words', () => {
  assert.equal(overview({ claims: 0, open: 0 }), '');
  assert.equal(overview({ claims: 18, open: 0 }), 'No open work would break any of the 18 promises on record.');
  const customers = [{ name: 'Later', renewsOn: '2027-06-01', atRisk: ['K-1'] }, { name: 'Halden Bank', renewsOn: '2027-01-15', atRisk: ['K-1'] }, { name: 'Safe', renewsOn: '2027-01-01', atRisk: [] }, { name: 'Past', renewsOn: '2026-12-01', atRisk: ['K-1'] }];
  assert.equal(overview({ claims: 18, open: 3, atRisk: { count: 3, arr: 410000 }, customers, today: '2026-12-20' }),
    '3 open work items would break promises 3 customers signed, worth $410,000 a year. Of them, Halden Bank renews first, on 2027-01-15, in 26 days.');
  assert.equal(overview({ claims: 2, open: 1, atRisk: { count: 0, arr: 0 }, today: '2026-12-20' }), '1 open work item would break promises on record. No customer on record has signed them yet.');
});

test('set 5: the rules on changes that say they are not using something', () => {
  const notes = Object.fromEntries(NEGATED_CASES.map((c) => [c.id, applyRules([], SAMPLE_CLAIMS, c.text).map((f) => f.claimId)]));
  // Denied, so no note: "will not put a replica in", "move the backups off", "remove the snippet", and the last
  // word on TLS 1.0 is "not re-enabling".
  assert.deepEqual([notes.x01, notes.x03, notes.x04, notes.x05], [[], [], [], []]);
  // ponytail: still a note, which holds nothing: "compared SendGrid" says nothing about use.
  assert.deepEqual(notes.x02, ['C02']);
  assert.deepEqual([notes.x06, notes.x07, notes.x08], [['C01'], ['C02'], ['C05']]);
  // "Drop the snippet on" puts it there, and a denial earlier on does not undo a later use.
  assert.deepEqual(stated('Drop the Hotjar snippet on the setup wizard.', /hotjar/gi), ['Hotjar']);
  assert.deepEqual(stated('We will not use Datadog for logs. Send traces to Datadog.', /datadog/gi), ['Datadog']);
});

test('adfToText reads what people see outside text nodes, and norm ignores invisible characters', () => {
  const doc = { type: 'doc', content: [{ type: 'expand', attrs: { title: 'Replicate the customer DB to us-east-1' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Details' }] }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'one' }, { type: 'hardBreak' }, { type: 'text', text: 'two' }] }] };
  const t = adfToText(doc);
  assert.match(t, /Replicate the customer DB to us-east-1/);
  assert.match(t, /one\ntwo/);
  assert.deepEqual(regionsIn(t), ['us-east-1']);
  assert.ok(norm('us-east\u200b-1').includes('us-east-1'));
});

test('a work item made a moment ago with no record waits; plural; a hidden contract value is left out of the cost line', () => {
  const now = Date.parse('2026-12-20T10:00:00Z');
  assert.equal(madeJustNow('2026-12-20T09:50:00Z', now), true);
  assert.equal(madeJustNow('2026-12-20T09:40:00Z', now), false);
  assert.equal(madeJustNow(undefined, now), false);
  assert.equal(plural(1, 'customer'), '1 customer');
  assert.equal(plural(2, 'customer'), '2 customers');
  const line = promiseCost({ items: 1, days: 4 }, null, { count: 1, arr: null });
  assert.match(line, /1 customer signed it: renewal/);
  assert.match(promiseCost({ items: 1, days: 4 }, null, { count: 4, arr: 1000 }), /4 customers signed it \(\$1,000 a year\)/);
});

test('a promise nobody confirmed for 90 days reminds its owner', () => {
  const now = new Date('2027-06-01T00:00:00Z');
  const claims = [
    { id: 'A', owner: 'u1', source: 'DPA v3', section: '§4.2', addedAt: '2027-01-02T00:00:00Z' },
    { id: 'B', owner: 'u1', source: 'DPA v3', section: '§6.1', addedAt: '2027-01-02T00:00:00Z', confirmedAt: '2027-05-01T00:00:00Z' },
    { id: 'C', owner: 'u2', source: 'Q', addedAt: '2027-01-02T00:00:00Z', status: 'revising' },
    { id: 'D', source: 'Q', addedAt: '2027-01-02T00:00:00Z' },
    { id: 'E', owner: 'u2', source: 'Q' },
  ];
  const due = reviewsDue(claims, now);
  assert.deepEqual([...due.keys()], ['u1']);
  assert.equal(due.get('u1').length, 1);
  assert.match(due.get('u1')[0], /^DPA v3 §4\.2: added 2027-01-02, 150 days ago/);
  // its own interval: confirmed 31 days ago, due when it asks for every 30 days
  assert.equal(reviewsDue([{ ...claims[1], reviewDays: 30 }], now).get('u1').length, 1);
});

test('customersFromCsv reads a Salesforce contract export and a HubSpot company export as they come', () => {
  const sf = customersFromCsv('Contract Number,Account Name,Contract Name,Status,Contract Start Date,Contract End Date,Contract Term,Owner Expiration Notice,Special Terms,Annual Revenue,Contract Value,Documents__c\n00000100,Halden Bank,MSA,Activated,2026-04-01,2027-03-31,12,30,Net 45,90000000,"420,000",DPA v3; MSA 2026');
  assert.deepEqual(sf.errors, []);
  assert.deepEqual(sf.customers[0], { name: 'Halden Bank', documents: ['DPA v3', 'MSA 2026'], arr: 420000, renewsOn: '2027-03-31' });
  const hs = customersFromCsv('Record ID,Company name,Company owner,Amount,Signed documents,Renewal date\n123,Lumen,Ana,"1,200",DPA v3,2027-01-15');
  assert.deepEqual(hs.customers[0], { name: 'Lumen', documents: ['DPA v3'], arr: 1200, renewsOn: '2027-01-15' });
  assert.throws(() => customersFromCsv('Account Name,Contract End Date\nX,2027-01-01'), /add the signed documents/);
});

test('promiseObjects sends each promise to Teamwork Graph linked to the open work that breaks it, without money', () => {
  const claims = [{ id: 'C01', source: 'DPA v3', section: '§4.2', text: 'Data stays in the EU.' }, { id: 'C02', source: 'MSA', text: 'TLS 1.2 or later.' }];
  const states = [{ issueKey: 'KAN-4', summary: 'Move logs to us-east-1', findings: [{ claimId: 'C01', verdict: 'breaks' }] },
    { issueKey: 'KAN-9', summary: 'Decided', findings: [{ claimId: 'C01', verdict: 'breaks', decision: { type: 'notify' } }] }];
  const [a, b] = promiseObjects(claims, states, 'https://x.atlassian.net/jira/apps/a/e', '2026-12-21T00:00:00.000Z');
  assert.equal(a.id, 'benar-promise-C01');
  assert.deepEqual(a.associations.set[0], { associationType: 'issueIdOrKeys', values: ['KAN-4'] });
  assert.match(a['atlassian:document'].content.text, /would make it untrue: 1 /);
  assert.doesNotMatch(a['atlassian:document'].content.text, /KAN-4|us-east-1/);
  assert.equal(b.associations, undefined);
  assert.match(b['atlassian:document'].content.text, /No open work/);
  assert.doesNotMatch(JSON.stringify([a, b]), /\$|arr/i);
  const [c] = promiseObjects([{ ...claims[0], pageId: '42' }], [...states, { issueKey: 'KAN-7', findings: [{ claimId: 'C01', verdict: 'breaks', decision: { type: 'notify', taskKey: 'KAN-8' } }] }], 'https://x.atlassian.net/jira/apps/a/e');
  assert.equal(c.url, 'https://x.atlassian.net/wiki/pages/viewpage.action?pageId=42');
  assert.deepEqual(c.associations.set[0].values, ['KAN-4', 'KAN-8']);
  assert.match(c['atlassian:document'].content.text, /told about 1 change to it/);
});

test('textRisk checks release notes against the promises by rules alone', () => {
  const claims = [{ id: 'C01', source: 'DPA v3', section: '§4.2', text: 'Customer Data is stored and processed only in data centres in the European Union (Frankfurt and Dublin).', regions: ['eu-central-1', 'eu-west-1'] }];
  const risky = textRisk(claims, 'Release 4.2: application logs now go to the us-east-1 bucket.');
  assert.equal(risky.status, 'At risk');
  assert.equal(risky.promises, 'DPA v3 §4.2');
  assert.match(risky.names, /us-east-1/);
  assert.equal(textRisk(claims, 'Release 4.2: faster dashboard.').status, 'No promise affected');
});

test('adfToText keeps checklist items, decisions and captions apart, so the rules see each name', () => {
  const t = (text) => [{ type: 'text', text }];
  const doc = { type: 'doc', content: [
    { type: 'taskList', content: [{ type: 'taskItem', content: t('Ship logs to us-east-1') }, { type: 'taskItem', content: t('Datadog dashboards') }] },
    { type: 'decisionList', content: [{ type: 'decisionItem', content: t('Go') }] },
    { type: 'mediaSingle', content: [{ type: 'media', attrs: {} }, { type: 'caption', content: t('Plan') }] },
  ] };
  assert.equal(adfToText(doc), 'Ship logs to us-east-1\nDatadog dashboards\nGo\nPlan\n');
  assert.deepEqual(applyRules([], SAMPLE_CLAIMS, adfToText(doc)).flatMap((f) => f.rule), ['us-east-1', 'Datadog']);
});

test('customersFromCsv refuses a second row for the same customer rather than count it twice', () => {
  const { customers, errors } = customersFromCsv('Account Name,Contract Value,Documents\nHalden,100,DPA v3\nhalden,200,MSA\nVireo,50,DPA v3');
  assert.deepEqual(customers.map((c) => c.name), ['Halden', 'Vireo']);
  assert.match(errors[0], /^Row 3 \(halden\): this customer is already on row 2/);
});

test('the digest mail is a list, and a summary cannot add markup to it', () => {
  assert.equal(digestHtml(['KAN-1 <img src=x> & co', 'b']), '<ul><li>KAN-1 &lt;img src=x&gt; &amp; co</li><li>b</li></ul>');
});
