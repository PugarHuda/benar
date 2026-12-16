import Resolver from '@forge/resolver';
import { Queue } from '@forge/events';
import * as app from './app.js';
import { isOpen } from './check.js';

const queue = new Queue({ key: 'benar-checks' });
const enqueue = (issueKey, force = false) => queue.push({ body: { issueKey, force } });

// ---------- UI ----------
const resolver = new Resolver();
const issueKeyOf = (context) => context.extension?.issue?.key;

resolver.define('issueView', ({ context }) => app.issueView(issueKeyOf(context)));
resolver.define('recheck', async ({ context }) => {
  await enqueue(issueKeyOf(context), true);
  return { queued: true };
});
// Decisions open the workflow gate, so they need edit rights on the work item.
resolver.define('decide', async ({ payload, context }) => {
  await app.requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  return app.decide(issueKeyOf(context), payload.claimId, payload.type, payload.note, context.accountId, await app.isAdmin());
});
resolver.define('reopen', async ({ payload, context }) => {
  await app.requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  return app.reopen(issueKeyOf(context), payload.claimId);
});

resolver.define('registerView', () => app.registerView());
resolver.define('listProjects', () => app.listProjects());
// The promise register and customer data are admin-only to change.
const adminOnly = (fn) => async (req) => {
  await app.requireAdmin();
  return fn(req);
};
resolver.define('saveClaim', adminOnly(({ payload }) => app.saveClaim({ ...payload, status: payload.id ? payload.status : 'active' })));
resolver.define('deleteClaim', adminOnly(({ payload }) => app.deleteClaim(payload.id)));
resolver.define('saveCustomer', adminOnly(({ payload }) => app.saveCustomer(payload)));
resolver.define('extractClaims', adminOnly(({ payload }) => app.extractClaims(payload.text, payload.source)));
resolver.define('loadSample', adminOnly(async ({ payload }) => {
  const keys = await app.loadSample(payload.projectKey);
  for (const k of keys) await enqueue(k);
  return { created: keys };
}));
resolver.define('removeSample', adminOnly(() => app.removeSample()));

export const handler = resolver.getDefinitions();

// ---------- background ----------
export async function onIssueEvent(event) {
  const created = event.eventType === 'avi:jira:created:issue';
  const textChanged = (event.changelog?.items || []).some((i) => ['summary', 'description'].includes(i.field));
  if (!created && !textChanged) return;
  await app.markPending(event.issue.key);
  await enqueue(event.issue.key);
}

export async function onCheck(event) {
  await app.checkIssue(event.body.issueKey, { force: event.body.force });
}

// ---------- Rovo agent actions and MCP tools ----------
const brief = ({ findings, total }) => ({
  verdict: findings.some((f) => f.verdict === 'breaks') ? 'BREAKS A PROMISE' : findings.some(isOpen) ? 'AT RISK' : 'NO PROMISE AFFECTED',
  findings: findings.map((f) => ({
    verdict: f.verdict,
    promise: f.claim?.text,
    source: `${f.claim?.source} ${f.claim?.section}`.trim(),
    evidence: f.changeQuote,
    why: f.why,
    open_question: f.question || undefined,
    customers: f.exposure.count,
    contract_value: f.exposure.arr,
    notice_days: f.exposure.noticeDays,
    decision: f.decision?.label,
  })),
  customers_affected: total.count,
  contract_value_at_risk: total.arr,
});

export async function checkChangeAction(payload) {
  const text = String(payload.change || '').trim().slice(0, 4000);
  if (text.length < 10) return { error: 'Describe the planned change in a sentence or more.' };
  if (!(await app.useCheckBudget())) return { error: 'Benar has reached its daily check limit on this site. Try again tomorrow.' };
  const [claims, customers] = await Promise.all([app.listClaims(), app.listCustomers()]);
  if (!claims.length) return { error: 'No promises recorded yet. Add them on the Benar page in Jira.' };
  const { findings } = await app.judge(text, claims);
  return brief(app.withExposure(findings, claims, customers));
}

export async function workItemAction(payload) {
  const key = String(payload.issueKey || payload.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { error: 'Give a work item key such as KAN-12.' };
  try {
    await app.requireIssue(key);
  } catch {
    return { error: `No work item ${key} that you can see.` };
  }
  const view = await app.issueView(key);
  if (view.pending) return { workItem: key, status: 'Not checked yet. Benar checks new and edited work items within a few minutes.' };
  return { workItem: key, checkedAt: view.checkedAt, ...brief(view) };
}

export async function findPromisesAction(payload) {
  const q = String(payload.query || '').toLowerCase();
  const [claims, customers] = await Promise.all([app.listClaims(), app.listCustomers()]);
  const hits = claims.filter((c) => !q || [c.text, c.topic, c.source].join(' ').toLowerCase().includes(q));
  return {
    promises: hits.slice(0, 30).map((c) => {
      const signed = customers.filter((cu) => (cu.documents || []).includes(c.source));
      return { id: c.id, promise: c.text, source: `${c.source} ${c.section}`.trim(), topic: c.topic, status: c.status, customers: signed.length };
    }),
    total: hits.length,
  };
}
