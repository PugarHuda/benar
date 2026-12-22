import { randomUUID } from 'node:crypto';
import Resolver from '@forge/resolver';
import { Queue } from '@forge/events';
import { kvs } from '@forge/kvs';
import * as checks from './checks.js';
import * as register from './register.js';
import { syncGraph } from './graph.js';
import { isOpen, statusLabel, agentsFile, textRisk } from './check.js';
import { requireAdmin, requireIssue, requireJiraUser, markPending, useCheckBudget, usePersonBudget, PERSON_DAILY_LIMIT, listClaims, listCustomers, listStates, entriesByPrefix, getState, claimsVersion, audit, textHash, jira, noteFailure, clearFailure, failuresToday } from './store.js';
import { route } from '@forge/api';

const queue = new Queue({ key: 'benar-checks' });
const job = (body) => queue.push({ body });
const check = (issueKey, force = false, actor) => job({ type: 'check', issueKey, force, ...(actor ? { actor } : {}) });

// ---------- work item panel ----------
const resolver = new Resolver();
const issueKeyOf = (context) => context.extension?.issue?.key;

resolver.define('issueView', ({ context }) => checks.issueView(issueKeyOf(context), context.accountId));
// A forced check is paid for from the site's daily allowance, so it needs edit rights like a decision.
resolver.define('recheck', async ({ context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  await check(issueKeyOf(context), true);
  return { queued: true };
});
// Decisions open the workflow gate, so they need edit rights on the work item.
resolver.define('decide', async ({ payload, context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  return checks.decide(issueKeyOf(context), payload.claimId, payload.type, payload.note, context.accountId);
});
resolver.define('reopen', async ({ payload, context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  return checks.reopen(issueKeyOf(context), payload.claimId, context.accountId);
});
// A safe version of the work item: proposed and checked first, written only when the person applies it.
resolver.define('suggest', async ({ payload, context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  return checks.suggest(issueKeyOf(context), { live: Boolean(payload?.live) });
});
resolver.define('applySuggestion', async ({ context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  await checks.applySuggestion(issueKeyOf(context), context.accountId);
  await check(issueKeyOf(context));
});
resolver.define('undoSuggestion', async ({ context }) => {
  await requireIssue(issueKeyOf(context), 'EDIT_ISSUES');
  await checks.undoSuggestion(issueKeyOf(context), context.accountId);
  await check(issueKeyOf(context));
});
// The promise owner may not edit the work item; seeing it is enough to answer for their own promise.
resolver.define('answerRequest', async ({ payload, context }) => {
  await requireIssue(issueKeyOf(context));
  return checks.answerRequest(issueKeyOf(context), payload.claimId, Boolean(payload.approve), context.accountId);
});

// ---------- Benar page ----------
// ponytail: the app id from manifest.yml; the Benar page is /jira/apps/<app id>/<environment id>.
const APP_ID = '11b59eba-5b6c-41e2-a931-9ca3da5fb665';
const benarPage = (c) => (c?.siteUrl && c?.environmentId ? `${c.siteUrl}/jira/apps/${APP_ID}/${c.environmentId}` : '');
resolver.define('registerView', async ({ context }) => {
  // Background jobs have no site address; Teamwork Graph objects link back to this page.
  if (benarPage(context) && (await kvs.get('meta:page')) !== benarPage(context)) await kvs.set('meta:page', benarPage(context));
  return register.registerView(benarPage(context), context.accountId);
});
resolver.define('listProjects', () => register.listProjects());
resolver.define('askGateHere', async ({ context }) => {
  await requireIssue(issueKeyOf(context));
  return checks.gateAnswer(issueKeyOf(context));
});
resolver.define('proveGate', async ({ payload, context }) => {
  const key = String(payload?.issueKey || '');
  await requireIssue(key, 'TRANSITION_ISSUES');
  return checks.proveGate(key, context.accountId);
});
resolver.define('questionnaireDraft', async ({ context }) => {
  await requireIssue(issueKeyOf(context));
  return register.questionnaireDraft(issueKeyOf(context));
});
resolver.define('sendQuestionnaire', async ({ payload, context }) => {
  await requireIssue(issueKeyOf(context), 'ADD_COMMENTS');
  return register.sendQuestionnaire(issueKeyOf(context), context.accountId, payload?.at ?? null);
});
resolver.define('askGate', async ({ payload }) => {
  const key = String(payload?.issueKey || '');
  await requireIssue(key);
  return checks.gateAnswer(key);
});
// The same rules-only search as the check-done-work tool, for anyone on the Promises tab; it names only work they can see.
resolver.define('checkDoneWork', ({ payload }) => doneWorkAction({ promise_id: payload?.id }));
resolver.define('confirmClaim', ({ payload, context }) => register.confirmClaim(payload?.id, context.accountId));
resolver.define('answerQuestionnaire', async ({ payload, context }) => {
  if (!(await usePersonBudget(context.accountId))) throw new Error(`You have used your ${PERSON_DAILY_LIMIT} checks for today. The rest of the site's checks are kept for work items.`);
  return register.answerQuestionnaire(payload.text);
});

// Everything that changes the register, shows customers or spends many checks is for Jira admins.
const admin = (name, fn) => resolver.define(name, async ({ payload, context }) => {
  await requireAdmin();
  return fn(payload || {}, context.accountId);
});
admin('previewClaim', async (p, actor) => {
  const id = await checks.startPreview(await register.cleanClaim(p.claim), { actor });
  await job({ type: 'preview', id });
  return { id };
});
admin('previewResult', (p) => kvs.get(`preview:${p.id}`));
// Open work the preview did not reach gets a check against the new wording.
const recheckAfter = async (r) => { for (const k of r?.recheck || []) await check(k); return r; };
admin('applyPreview', async (p, actor) => recheckAfter(await checks.applyPreview(p.id, actor)));
admin('saveDetails', async (p, actor) => register.saveDetails(await register.cleanClaim(p.claim), actor));
// A new promise applies to work already under way, so all open work is judged against it.
admin('addClaim', async (p, actor) => {
  const claim = { ...(await register.cleanClaim({ ...p.claim, id: undefined })), addedAt: new Date().toISOString() };
  await kvs.set(`claim:${claim.id}`, claim);
  const id = await checks.startPreview(claim, { apply: true, actor });
  await job({ type: 'preview', id });
  return { id: claim.id };
});
admin('deleteClaim', async (p, actor) => {
  await register.deleteClaim(p.id, actor);
  await job({ type: 'cleanup' });
});
admin('extractClaims', (p) => register.extractClaims(p.text, p.source));
admin('extractFromPage', (p) => register.extractFromPage(p.url));
admin('extractFromPdf', (p) => register.extractFromPdf(p));
admin('importCustomers', (p, actor) => register.importCustomers(p.csv, actor));
admin('setTerm', (p, actor) => register.setTerm(p, actor));
admin('findConflicts', () => register.findConflicts());
admin('resolveConflict', (p, actor) => register.resolveConflict(p, actor));
// An answer sent to a customer is a promise too: record it, bind the customer to it, and judge open work against it.
admin('recordAnswer', async (p, actor) => {
  const claim = await register.recordAnswer(p, actor);
  const id = await checks.startPreview(claim, { apply: true, actor });
  await job({ type: 'preview', id });
  return { id: claim.id };
});
admin('toggleObjection', (p, actor) => checks.toggleObjection(p.issueKey, p.customerId, actor));
admin('deleteCustomer', (p, actor) => register.deleteCustomer(p.id, actor));
admin('checkOpenWork', async (p) => {
  const keys = await register.openWorkIn(p.projectKey);
  for (const k of keys) await check(k);
  return { queued: keys.length };
});
admin('recheckFailed', async (p, actor) => {
  const keys = Object.keys(await failuresToday());
  for (const k of keys) await check(k, true, actor);
  return { queued: keys.length };
});
admin('reviseTask', (p, actor) => register.reviseTask(p.claimId, actor));
admin('shippedTask', (p, actor) => register.shippedTask(p.id, p.issueKey, actor));
// Development only: send the Monday digest as of a given day, to see its lines without waiting for Monday.
admin('runDigest', async (p) => {
  if (!register.isDev()) throw new Error('Development only.');
  const at = new Date(`${String(p?.day || '').slice(0, 10)}T09:00:00Z`);
  if (Number.isNaN(at.getTime()) || at.getUTCDay() !== 1) throw new Error('Give a Monday as YYYY-MM-DD.');
  await register.weeklyDigest(at);
  return { sent: true };
});
admin('auditView', () => register.auditView());
admin('auditCsv', (p) => register.auditCsv(p?.claimId));
admin('customerCsv', (p) => register.customerCsv(p?.customerId));
admin('verifyAudit', () => register.verifyAudit());
admin('setGateMode', (p, actor) => checks.setGateMode(p?.mode, actor));
admin('runBenchmark', async (p) => {
  // Safe-version and questionnaire sets: development only, results in the logs and bench:safe:* / bench:questions.
  if (p.kind && register.isDev()) return job({ type: 'benchmark', kind: p.kind });
  const last = await kvs.get('bench:latest');
  const next = Date.parse(last?.startedAt || last?.at || 0) + 3600e3;
  // ponytail: per site only. The hourly AI allowance is shared by every site, so this stops one site draining it, not many.
  if (!register.isDev() && Date.now() < next) throw new Error(`The random cases run once an hour per site, because every site with Benar shares one hourly AI allowance. Try again after ${new Date(next).toUTCString().slice(17, 22)} UTC.`);
  await kvs.set('bench:latest', { status: 'running', startedAt: new Date().toISOString() });
  await job({ type: 'benchmark', full: p.full === true && register.isDev() });
});
admin('loadSample', async (p, actor) => {
  const { keys, added } = await register.loadSample(p.projectKey, actor);
  for (const k of keys) await check(k);
  return { created: keys, added };
});
admin('removeSample', async (_p, actor) => {
  await register.removeSample(actor);
  await job({ type: 'cleanup' });
});

export const handler = resolver.getDefinitions();

// ---------- Confluence macro ----------
// Its own resolver: page readers may have no Jira access, so they reach one document only, the one saved in the macro.
const macro = new Resolver();
macro.define('documentStatus', ({ context }) => {
  const source = context.extension?.config?.source;
  return register.documentStatus(source?.value || source);
});
macro.define('documentSources', async () => {
  await requireJiraUser();
  return register.documentSources();
});
export const macroHandler = macro.getDefinitions();

// The label next to the always-visible Benar section on a work item.
export async function issueStatus({ extension }) {
  const [label, type] = statusLabel(await getState(extension.issue.key));
  return { status: { type: 'lozenge', value: { label, type } } };
}

// ---------- background ----------
export async function onIssueEvent(event) {
  const key = event.issue.key;
  // A comment can change the plan, so work Benar already knows is judged again.
  if (event.eventType === 'avi:jira:commented:issue') {
    if (await getState(key)) { await kvs.set(`talk:${key}`, new Date().toISOString()); await check(key); }
    else if (await kvs.get(`notice:${key}`)) await job({ type: 'notice', taskKey: key, actor: event.atlassianId }); // a copy of the notice, pasted
    return;
  }
  const changed = (event.changelog?.items || []).map((i) => i.field);
  // Jira events carry no labels, so a notify task is recognised by its stored link.
  if ((changed.includes('status') || changed.includes('Attachment')) && (await kvs.get(`notice:${key}`))) await job({ type: 'notice', taskKey: key, actor: event.atlassianId });
  const created = event.eventType === 'avi:jira:created:issue';
  if (created || changed.includes('labels') || changed.includes('description')) await job({ type: 'questionnaire', issueKey: key });
  // A moved work item gets a new key, and Benar's record is under the old one: judge it again under the new key.
  if (!created && !['summary', 'description', 'Key', 'project'].some((f) => changed.includes(f))) return;
  await markPending(key);
  await check(key, false, event.atlassianId);
  // A subtask is part of its parent's plan: a new or renamed one means the parent is judged again.
  if ((created || changed.includes('summary')) && event.issue.fields?.issuetype?.subtask !== false) {
    const parent = (await jira(route`/rest/api/3/issue/${key}?fields=parent`).catch(() => null))?.fields?.parent?.key;
    if (parent && (await getState(parent))) { await kvs.set(`talk:${parent}`, new Date().toISOString()); await check(parent); }
  }
}

// The workflow gate. Fails closed: if Benar cannot tell, the work item waits.
export async function validateGate(args) {
  try {
    await checks.noteGateSeen(args.issue.key, args.transition).catch((e) => console.warn('gate seen', e.message));
    return await checks.gate(args.issue.key);
  } catch (e) {
    console.warn('gate failed', e.message);
    return { result: false, errorMessage: 'Benar could not check this work item just now. Try again in a minute.' };
  }
}

export const onPageEvent = (event) => register.pageUpdated(event.content?.id);
export async function daily() {
  await register.snapshot();
  if (await register.endPromises()) await checks.dropRemovedPromises();
  await register.sealAudit();
  await checks.reviewDecisions();
  await register.weeklyDigest();
  // Work items the daily check limit kept waiting: a new day has a new allowance.
  for (const s of await listStates()) if (s.waiting && !s.hash) await check(s.issueKey);
  // A comment the gate still holds for (the limit ran out, or its check failed): try again with the new day's allowance.
  for (const { key } of await entriesByPrefix('talk:')) await check(key.slice(5));
  await syncGraph().catch((e) => console.warn('Teamwork Graph', e.message));
}

export async function onJob({ body }) {
  if (body.type === 'preview') return recheckAfter(await checks.runPreview(body.id));
  if (body.type === 'notice') return checks.noticeTaskMoved(body.taskKey, body.actor);
  if (body.type === 'cleanup') return checks.dropRemovedPromises();
  if (body.type === 'questionnaire') return register.answerWorkItem(body.issueKey);
  if (body.type === 'benchmark') return register.benchmark(body.full, body.kind);
  try {
    const done = await checks.checkIssue(body.issueKey, { force: body.force, actor: body.actor });
    await clearFailure(body.issueKey).catch(() => {});
    await syncGraph().catch((e) => console.warn('Teamwork Graph', e.message));
    return done;
  } catch (e) {
    if (!e.quota) {
      await noteFailure(body.issueKey, e.message).catch(() => {});
      throw e;
    }
    // Try again when the hour is over. Forge delays a job by 15 minutes at most, so this can take a few rounds.
    const wait = 3600 - (Math.floor(Date.now() / 1000) % 3600) + Math.ceil(Math.random() * 90);
    return queue.push({ body, delayInSeconds: Math.min(900, wait) });
  }
}

// ---------- Rovo agent actions and MCP tools ----------
const IMPACT = { major: 'BREAKS A PROMISE', minor: 'AT RISK', patch: 'NO PROMISE AFFECTED' };
const brief = ({ findings, affected }) => ({
  verdict: findings.some((f) => f.verdict === 'breaks') ? IMPACT.major : findings.some(isOpen) ? IMPACT.minor : IMPACT.patch,
  findings: findings.map((f) => ({
    verdict: f.verdict,
    promise: f.claim?.text,
    source: `${f.claim?.source} ${f.claim?.section}`.trim(),
    evidence: f.changeQuote,
    written_by_app_or_agent: f.byApp || undefined,
    confirmed_by_rule: f.rule && !f.ruleOnly ? `names ${f.rule.join(', ')}` : undefined,
    why: f.why,
    open_question: f.question || undefined,
    customers: f.exposure.count,
    contract_value: f.exposure.arr,
    notice_days: f.exposure.noticeDays,
    decision: f.decision?.label,
  })),
  customers_affected: affected.count,
  contract_value_at_risk: affected.arr,
  longest_notice_days: affected.noticeDays,
});

// Every check through Rovo or MCP leaves a receipt: the exact text, the verdict and the promises it was checked against.
// A coding agent puts its id in the pull request, and a reviewer looks it up.
// Promise texts, signer counts and contract values are for Jira users of the site, as in the app itself.
const jiraUsersOnly = (fn) => async (...args) => {
  try {
    await requireJiraUser();
  } catch {
    return { error: 'Only Jira users of this site can use Benar.' };
  }
  return fn(...args);
};

export const checkChangeAction = jiraUsersOnly(async (payload, context) => {
  const text = String(payload.change || '').trim().slice(0, 12000);
  if (text.length < 10) return { error: 'Describe the planned change in a sentence or more.' };
  const [claims, customers] = await Promise.all([listClaims(), listCustomers()]);
  if (!claims.length) return { error: 'No promises recorded yet. Add them on the Benar page in Jira.' };
  if (!(await usePersonBudget(context?.principal?.accountId))) return { error: `You have used your ${PERSON_DAILY_LIMIT} checks for today. The rest of the site's checks are kept for work items.` };
  if (!(await useCheckBudget())) return { error: 'Benar has reached its daily check limit on this site. Try again tomorrow.' };
  const { findings } = await checks.judge(text, claims);
  const result = brief(checks.withExposure(findings, claims, customers));
  const receipt = `R${randomUUID().replace(/-/g, '').slice(0, 24).toUpperCase()}`; // 96 random bits: not guessable
  const by = context?.principal?.accountId || null;
  await kvs.set(`receipt:${receipt}`, { receipt, at: new Date().toISOString(), by, change: text, textHash: textHash(text), claimsVersion: await claimsVersion(), ...result });
  await audit({ actor: by || 'Rovo or MCP', action: 'Planned change checked', detail: `Receipt ${receipt}: ${result.verdict}`, evidence: `"${text.slice(0, 300)}"` });
  return { ...result, receipt, receipt_note: `Put "Benar check ${receipt}" in the pull request. Anyone can look it up with get-check-receipt.` };
});

export async function receiptAction(payload) {
  try {
    await requireJiraUser();
  } catch {
    return { error: 'Only Jira users of this site can look up Benar checks.' };
  }
  const id = String(payload.receipt || '').trim().replace(/^Benar check\s+/i, '').toUpperCase();
  const r = /^R[A-Z0-9]{6,32}$/.test(id) ? await kvs.get(`receipt:${id}`) : null;
  if (!r) return { error: `No Benar check ${id || '(empty)'}.` };
  const current = r.claimsVersion === (await claimsVersion());
  const now = String(payload.change || '').trim();
  // The full text, trimmed and cut as when it was checked: a short hash could be matched on purpose.
  const same = now ? now.slice(0, 12000) === r.change : undefined;
  const notes = [current ? 'The promises have not changed since this check.' : 'Promises were added or reworded since this check. Check the change again before relying on it.'];
  if (same === false) notes.push('The change as described now is not the text that was checked. Check it again.');
  return { ...r, promises_changed_since: !current, same_change_as_checked: same, note: notes.join(' ') };
}

export async function workItemAction(payload) {
  const key = String(payload.issueKey || payload.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { error: 'Give a work item key such as KAN-12.' };
  try {
    await requireIssue(key);
  } catch {
    return { error: `No work item ${key} that you can see.` };
  }
  const view = await checks.issueView(key);
  if (view.pending) return { workItem: key, status: 'Not checked yet. Benar checks new and edited work items within a few minutes.' };
  if (view.generated) return { workItem: key, status: view.note };
  return { workItem: key, checkedAt: view.checkedAt, status: statusLabel(view)[0], decisions_needed: view.findings.filter((f) => f.open).length, ...brief(view), waiting_for_customer_notice: view.shipping.waiting || undefined, earliest_ship_date: view.shipping.shipAfter?.slice(0, 10), rollout_in_steps: view.rollout || undefined };
}

// MCP and Rovo: what Jira would answer if this work item were moved to Done now. Nothing moves.
export async function gateAction(payload) {
  const key = String(payload.issueKey || payload.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { error: 'Give a work item key such as KAN-12.' };
  try {
    await requireIssue(key);
  } catch {
    return { error: `No work item ${key} that you can see.` };
  }
  const a = await checks.gateAnswer(key);
  return {
    workItem: key,
    canMoveToDone: !a.holds,
    gateMode: a.mode,
    jiraWouldSay: a.message || null,
    next: a.holds ? 'Do not close it. Open the Benar panel on the work item: someone has to change the design, notify customers, revise the promise or mark it not affected.' : 'Benar would not hold it.',
  };
}

export const findPromisesAction = jiraUsersOnly(async (payload) => {
  const q = String(payload.query || '').toLowerCase();
  const { claims } = await register.registerView();
  const hits = claims.filter((c) => !q || [c.text, c.topic, c.source].join(' ').toLowerCase().includes(q));
  return {
    promises: hits.slice(0, 30).map((c) => ({ id: c.id, promise: c.text, source: `${c.source} ${c.section}`.trim(), topic: c.topic, standing: c.standing, customers: c.signed })),
    total: hits.length,
  };
});

// For an agent: finished work that already names a region, vendor or TLS version a promise does not allow. Rules only.
export async function doneWorkAction(payload) {
  try {
    await requireJiraUser();
  } catch {
    return { error: 'Only Jira users of this site can use Benar.' };
  }
  // A drafted promise can be tried too: its limits without an id.
  const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  let claim;
  if (payload.promise_id) claim = (await listClaims()).find((c) => c.id === String(payload.promise_id).trim());
  else {
    try {
      claim = await register.cleanClaim({ text: String(payload.promise || 'Drafted promise'), source: 'Draft', regions: list(payload.regions), vendors: list(payload.vendors), minTls: String(payload.min_tls || '') });
    } catch (e) {
      return { error: e.message };
    }
  }
  if (!claim) return { error: 'Give a promise id, as find-promises returns it, or the regions, vendors or lowest TLS version of a drafted promise.' };
  const source = `${claim.source} ${claim.section || ''}`.trim();
  if (!(claim.regions?.length || claim.vendors?.length || claim.minTls)) return { promise: claim.text, source, found: [], note: 'This promise has no regions, vendors or TLS version on record, so the rules have nothing to look for.' };
  const found = await checks.shippedByRules(claim);
  return {
    promise: claim.text, source, searched: 'Work finished in the last 90 days that you can see, newest 100.',
    found: found.map((r) => ({ work_item: r.issueKey, summary: r.summary, why: r.why })),
    note: found.length ? 'Named by the promise limits alone, without the AI check: look at each before saying the promise was broken.' : 'None of that work names something this promise does not allow.',
  };
}

// The promises as they are now, for a coding agent: an AGENTS.md written once goes stale when a promise changes.
export const agentInstructionsAction = jiraUsersOnly(async () => ({ instructions: agentsFile(await listClaims()) }));

export const openDecisionsAction = jiraUsersOnly(async () => ({ open_decisions: await register.openDecisions() }));

export const questionnaireAction = jiraUsersOnly(async (payload, context) => {
  try {
    if (!(await usePersonBudget(context?.principal?.accountId))) return { error: `You have used your ${PERSON_DAILY_LIMIT} checks for today.` };
    return { answers: await register.answerQuestionnaire(payload.questions) };
  } catch (e) {
    return { error: e.message };
  }
});

// A Jira Automation step: Benar's last check of a work item, as smart values, from storage only (no AI, no check budget).
// With stopIfBroken the rule stops while the work item would make a promise untrue and nobody has decided on it.
export async function automationCheck(payload) {
  const key = String(payload?.issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { errors: [{ message: `Benar: "${key}" is not a work item key. Use {{issue.key}}.` }] };
  try {
    await requireIssue(key);
  } catch {
    return { errors: [{ message: `Benar: no work item ${key} that the rule actor can see.` }] };
  }
  const view = await checks.issueView(key);
  const open = (view.findings || []).filter((f) => f.open);
  const promises = [...new Set(open.map((f) => `${f.claim?.source} ${f.claim?.section || ''}`.trim()))].join(', ');
  const status = view.pending ? 'Not checked yet' : view.generated ? 'Benar task' : statusLabel(view)[0];
  const stop = payload.stopIfBroken === true || payload.stopIfBroken === 'true';
  if (stop && open.length) return { errors: [{ message: `Benar: ${key} would make a promise to customers untrue (${promises}). Record a decision in the Benar panel on the work item.` }] };
  // An edit or a comment Benar has not read yet may break a promise: the rule waits for the check, as the gate does.
  if (stop && (view.pending || view.talk)) return { errors: [{ message: `Benar: the latest edit or comment on ${key} has not been checked yet. Run the rule again in a few minutes.` }] };
  return { status, openFindings: open.length, promises, checkedAt: view.checkedAt || '' };
}

export { onConnectionChange as onGraphConnection } from './graph.js';

// Jira Automation, "Benar: check text against promises": no work item needed, rules only.
export async function automationText(payload) {
  const out = textRisk(await listClaims(), payload?.text);
  const stop = payload?.stopIfAtRisk === true || payload?.stopIfAtRisk === 'true';
  if (stop && out.status === 'At risk') return { errors: [{ message: `Benar: the text names ${out.names}, which ${out.promises} does not allow. Change the plan or record a decision in Jira first.` }] };
  return out;
}
