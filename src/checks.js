// Checking work items, recording decisions, and re-judging when a promise changes.
import { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { chat } from '@forge/llm';
import { MODEL, buildMessages, parseReply, FINDINGS_SCHEMA, verifyFindings, exposure, isOpen, applyRules, shipping, addDays, impact, keywordBaseline } from './check.js';
import {
  GENERATED_LABEL, DAILY_CHECK_LIMIT, listClaims, listCustomers, listStates, getState, putState, claimsVersion, bumpClaimsVersion, textHash,
  useCheckBudget, audit, jira, isAdmin, fetchIssues, readIssue, markPending, setIssueProperty, createLinkedTask, para, newId,
} from './store.js';

export const OVERDUE_DAYS = 3;

// ---------- the model ----------
export async function askModel(messages, key, schema, maxTokens) {
  const tool = { name: `report_${key}`, description: `Report the ${key}. Use an empty list when there are none.`, parameters: schema };
  for (let attempt = 1; ; attempt += 1) {
    const res = await chat({ model: MODEL, messages, max_completion_tokens: maxTokens, tools: [{ type: 'function', function: tool }], tool_choice: { type: 'function', function: { name: tool.name } } });
    const choice = res.choices?.[0];
    try {
      if (choice?.finish_reason === 'length') throw new Error('The model ran out of room for its answer.');
      return { raw: parseReply(choice?.message?.tool_calls?.[0]?.function?.arguments, key), usage: res.usage || null };
    } catch (e) {
      console.warn('unusable reply', choice?.finish_reason, e.message);
      if (attempt === 2) throw e; // the gate stays closed; "Check again" retries
    }
  }
}
const ask = (changeText, claims) => askModel(buildMessages(claims, changeText), 'findings', FINDINGS_SCHEMA, 3000);

export async function judge(changeText, claims) {
  const { raw, usage } = await ask(changeText, claims);
  return { findings: applyRules(verifyFindings(raw, claims, changeText), claims, changeText), usage };
}

export function withExposure(findings, claims, customers) {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const rows = findings.map((f) => ({ ...f, claim: byId.get(f.claimId), exposure: exposure([f.claimId], claims, customers) }));
  return { findings: rows, total: exposure(rows.filter(isOpen).map((f) => f.claimId), claims, customers) };
}

// Keep a decision only for the same work item text and the same promise wording; keep the date a finding first appeared.
function carryOver(findings, prev, hash, claims) {
  const before = new Map((prev?.findings || []).map((f) => [f.claimId, f]));
  const wording = new Map(claims.map((c) => [c.id, c.text]));
  return findings.map((f) => {
    const old = before.get(f.claimId);
    const d = old?.decision;
    return { ...f, since: old?.since || new Date().toISOString(), ...(d && d.hash === hash && d.claimText === wording.get(f.claimId) ? { decision: d } : {}) };
  });
}

async function watchOwners(issueKey, findings, prev, claims) {
  const known = new Set((prev?.findings || []).filter(isOpen).map((f) => f.claimId));
  const owners = new Set(findings.filter((f) => isOpen(f) && !known.has(f.claimId)).map((f) => claims.find((c) => c.id === f.claimId)?.owner).filter(Boolean));
  for (const owner of owners) {
    await jira(route`/rest/api/3/issue/${issueKey}/watchers`, { method: 'POST', body: JSON.stringify(owner) }).catch((e) => console.warn('watch failed', e.message));
  }
}

export async function checkIssue(issueKey, { force = false } = {}) {
  const issue = await readIssue(issueKey);
  if (issue.labels.includes(GENERATED_LABEL)) return setIssueProperty({ issueKey, findings: [] }); // Benar's own task: never held
  const claims = await listClaims();
  const prev = await getState(issueKey);
  const hash = textHash(issue.text);
  const version = await claimsVersion();
  if (!force && prev && prev.hash === hash && prev.claimsVersion === version) {
    await setIssueProperty(prev);
    return prev;
  }

  let state = { issueKey, summary: issue.summary, hash, claimsVersion: version, checkedAt: new Date().toISOString(), model: MODEL, findings: [] };
  if (!claims.length) {
    state.note = 'No promises yet. Add them on the Benar page.';
  } else if (!(await useCheckBudget())) {
    state = { ...(prev || state), hash: null, note: `Daily check limit (${DAILY_CHECK_LIMIT}) reached; checks resume tomorrow. The workflow gate stays closed until this work item is checked.` };
    await putState(state);
    return state; // issue property keeps pending: true
  } else {
    const { findings, usage } = await judge(issue.text, claims);
    state.findings = findings;
    state.usage = usage;
  }
  state.findings = carryOver(state.findings, prev, hash, claims);
  await putState(state);
  // Edited again while we were checking: leave the gate pending for the queued re-check.
  if (textHash((await readIssue(issueKey)).text) === hash) await setIssueProperty(state);
  await watchOwners(issueKey, state.findings, prev, claims);
  if (state.findings.some(isOpen)) {
    await audit({ actor: 'Benar', action: 'Checked', issueKey, detail: `${impact(state.findings)}: ${state.findings.filter(isOpen).map((f) => f.claimId).join(', ')}`, evidence: state.findings.filter(isOpen).map((f) => `"${f.changeQuote}"`).join(' | ') });
  }
  return state;
}

// ---------- decisions ----------
// Decisions apply to one version of the text; refuse them if the work item changed since its check.
async function freshState(issueKey) {
  const [state, issue] = await Promise.all([getState(issueKey), readIssue(issueKey)]);
  if (!state || !state.hash || state.hash !== textHash(issue.text)) throw new Error('This work item changed since its last check. Wait for the new check, or select Check again.');
  return { state, issue };
}

// Write a decision only if nothing moved underneath it: same text, same check.
async function saveDecisionState(state) {
  const [now, issue] = await Promise.all([getState(state.issueKey), readIssue(state.issueKey)]);
  if (!now || now.checkedAt !== state.checkedAt || textHash(issue.text) !== state.hash) {
    throw new Error('This work item was edited or re-checked meanwhile. Reload the panel and decide again.');
  }
  await putState(state);
  await setIssueProperty(state);
  // ponytail: re-read closes most of the edit race; a revision token in the property would close it fully
  if (textHash((await readIssue(state.issueKey)).text) !== state.hash) await markPending(state.issueKey);
}

// The panel and Rovo only need totals; customer names stay on the admin-only Benar page.
export const hideNames = ({ customers: _hidden, ...rest }) => rest;

export async function issueView(issueKey) {
  const [state, claims, customers] = await Promise.all([getState(issueKey), listClaims(), listCustomers()]);
  if (!state) return { issueKey, pending: true, claimCount: claims.length };
  const { findings, total } = withExposure(state.findings, claims, customers);
  return {
    ...state,
    findings: findings.map((f) => ({ ...f, open: isOpen(f), exposure: hideNames(f.exposure) })),
    total: hideNames(total),
    impact: impact(state.findings),
    shipping: shipping(state.findings),
    claimCount: claims.length,
  };
}

const DECISIONS = {
  redesign: 'Change the design so the promise stays true',
  notify: 'Notify customers before shipping',
  revise: 'Revise the promise',
  not_affected: 'Not affected',
};

export async function decide(issueKey, claimId, type, note, accountId) {
  if (!DECISIONS[type]) throw new Error('Unknown decision');
  if (type === 'not_affected' && !String(note || '').trim()) throw new Error('Say why the promise is not affected.');
  const { state, issue } = await freshState(issueKey);
  const f = state.findings.find((x) => x.claimId === claimId);
  if (!f) throw new Error('Finding not found; re-run the check.');
  const [claims, customers] = await Promise.all([listClaims(), listCustomers()]);
  const claim = claims.find((c) => c.id === claimId);
  if (!claim) throw new Error('This promise was removed; re-run the check.');
  // Waving a finding through or changing the promise is the owner's call, not the author's.
  if (claim.owner && claim.owner !== accountId && ['revise', 'not_affected'].includes(type) && !(await isAdmin())) {
    throw new Error('This promise has an owner. Only the owner or a Jira admin can record this decision.');
  }
  const exp = exposure([claimId], claims, customers);
  const at = new Date().toISOString();
  const decision = { type, label: DECISIONS[type], note: String(note || '').slice(0, 2000), by: accountId, at, hash: state.hash, claimText: claim.text };
  if (type === 'notify') {
    decision.noticeDays = exp.noticeDays;
    decision.taskKey = await createLinkedTask(issue, `Notify ${exp.count} customers before ${issue.key}: ${claim.source} ${claim.section}`, [
      para(`${issue.key} would change this promise: "${claim.text}" (${claim.source} ${claim.section}).`),
      para(`Send the notice, then move this task to Done. That starts the ${exp.noticeDays}-day notice period. If the notice goes out today, ${issue.key} can ship on ${addDays(at, exp.noticeDays).slice(0, 10)} at the earliest.`),
      para(`${exp.count} customers signed ${claim.source}. Who they are is on the Benar page (Jira admins only), not in this task.`),
      para(`Draft notice: "We plan a change that affects ${claim.source} ${claim.section}. ${f.why} We will make this change no earlier than ${exp.noticeDays} days from this notice. Reply to this message with any questions or objections."`),
    ], claim.owner);
    await kvs.set(`notice:${decision.taskKey}`, { issueKey, claimId });
  }
  if (type === 'revise') {
    decision.taskKey = await createLinkedTask(issue, `Revise ${claim.source} ${claim.section} for ${issue.key}`, [
      para(`Current wording: "${claim.text}"`),
      para(`Why it needs revising: ${f.why}`),
      para(`${exp.count} customers signed ${claim.source}. Check whether the new wording needs their agreement.`),
      para('Try the new wording on the Benar page first (Promises, Edit, Preview). It shows which open work items become safe and which start to break it.'),
    ], claim.owner);
    await kvs.set(`claim:${claim.id}`, { ...claim, status: 'revising' });
  }
  f.decision = decision;
  await saveDecisionState(state);
  await audit({ actor: accountId, action: `Decided: ${DECISIONS[type]}`, issueKey, promise: claim.text, source: `${claim.source} ${claim.section}`.trim(), detail: [decision.note, decision.taskKey && `Task ${decision.taskKey}`].filter(Boolean).join(' · '), evidence: `"${f.changeQuote}"` });
  return issueView(issueKey);
}

export async function reopen(issueKey, claimId, accountId) {
  const { state } = await freshState(issueKey);
  const f = state.findings.find((x) => x.claimId === claimId);
  if (!f) throw new Error('Finding not found; re-run the check.');
  const was = f.decision?.label;
  delete f.decision;
  await saveDecisionState(state);
  await audit({ actor: accountId, action: 'Reopened', issueKey, detail: `${claimId}; was: ${was}`, evidence: `"${f.changeQuote}"` });
  return issueView(issueKey);
}

// The notify task moved. Done means the notice went out, which starts the clock; reopening it stops the clock.
export async function noticeTaskMoved(taskKey, actor) {
  const link = await kvs.get(`notice:${taskKey}`);
  if (!link) return;
  const state = await getState(link.issueKey);
  const d = state?.findings.find((f) => f.claimId === link.claimId)?.decision;
  if (!d || d.taskKey !== taskKey) return;
  const done = Boolean((await fetchIssues([taskKey], 'app')).get(taskKey)?.done);
  if (done === Boolean(d.sentAt)) return;
  if (done) d.sentAt = new Date().toISOString();
  else delete d.sentAt;
  await putState(state);
  const issue = await readIssue(link.issueKey);
  if (textHash(issue.text) === state.hash) await setIssueProperty(state);
  const { shipAfter } = shipping(state.findings);
  if (done && shipAfter && !issue.duedate) {
    await jira(route`/rest/api/3/issue/${link.issueKey}`, { method: 'PUT', body: JSON.stringify({ fields: { duedate: shipAfter.slice(0, 10) } }) }).catch((e) => console.warn('due date not set', e.message));
  }
  await audit({ actor: actor || 'Jira', action: done ? 'Customer notice sent' : 'Customer notice withdrawn', issueKey: link.issueKey, detail: `Task ${taskKey}${done ? `; earliest ship date ${shipAfter.slice(0, 10)}` : ''}` });
}

// ---------- when a promise changes ----------
async function eachLimit(list, limit, fn) {
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

// Work items Benar has checked that are not finished yet.
async function openStates(max) {
  const states = (await listStates()).filter((s) => s.hash);
  const issues = await fetchIssues(states.map((s) => s.issueKey), 'app');
  return states.filter((s) => issues.has(s.issueKey) && !issues.get(s.issueKey).done).sort((a, b) => b.checkedAt.localeCompare(a.checkedAt)).slice(0, max);
}

const PREVIEW_MAX = 60; // ponytail: the 60 most recently checked open work items; page through all of them if a site needs it

// Judge one promise (as drafted) against all open work. Runs in the queue; the page polls the stored result.
export async function runPreview(id) {
  const job = await kvs.get(`preview:${id}`);
  if (!job) return;
  const rows = [];
  let stopped;
  const states = await openStates(PREVIEW_MAX);
  await eachLimit(states, 5, async (s) => {
    if (stopped) return;
    try {
      const issue = await readIssue(s.issueKey);
      if (textHash(issue.text) !== s.hash) return; // edited; its own check is on the way
      if (!(await useCheckBudget())) { stopped = 'Daily check limit reached before all work items were tried.'; return; }
      const [after] = (await judge(issue.text, [job.claim])).findings;
      rows.push({ issueKey: s.issueKey, summary: s.summary, hash: s.hash, before: s.findings.find((f) => f.claimId === job.claim.id)?.verdict || null, after: after || null });
    } catch (e) {
      stopped = e.message;
    }
  });
  await kvs.set(`preview:${id}`, { ...job, status: 'done', rows, total: states.length, stopped: stopped || null }, { ttl: { value: 1, unit: 'DAYS' } });
  if (job.apply) await applyPreview(id, job.actor);
}

export async function startPreview(claim, { apply = false, actor } = {}) {
  const id = newId('P');
  await kvs.set(`preview:${id}`, { id, claim, apply, actor, status: 'running' }, { ttl: { value: 1, unit: 'DAYS' } });
  return id;
}

// Save the drafted wording with the results the person just looked at, so what they approved is what happens.
export async function applyPreview(id, actor) {
  const job = await kvs.get(`preview:${id}`);
  if (!job || job.status !== 'done') throw new Error('Run the preview first.');
  const old = (await listClaims()).find((c) => c.id === job.claim.id);
  await kvs.set(`claim:${job.claim.id}`, job.claim);
  await bumpClaimsVersion();
  const version = await claimsVersion();
  const claims = await listClaims();
  for (const row of job.rows) {
    const state = await getState(row.issueKey);
    if (!state || state.hash !== row.hash) continue;
    const merged = [...state.findings.filter((f) => f.claimId !== job.claim.id), ...(row.after ? [row.after] : [])];
    const next = { ...state, findings: carryOver(merged, state, state.hash, claims), claimsVersion: version };
    await putState(next);
    await setIssueProperty(next);
    await watchOwners(row.issueKey, next.findings, state, claims);
  }
  if (!old || old.text !== job.claim.text) {
    await audit({ actor, action: old ? 'Promise reworded' : 'Promise added', promise: job.claim.text, source: `${job.claim.source} ${job.claim.section}`.trim(), detail: old ? `Was: "${old.text}"` : '' });
  }
  return { applied: job.rows.length };
}

// Findings about promises that no longer exist must not hold work.
export async function dropRemovedPromises() {
  const ids = new Set((await listClaims()).map((c) => c.id));
  for (const state of await listStates()) {
    const kept = state.findings.filter((f) => ids.has(f.claimId));
    if (kept.length === state.findings.length) continue;
    const next = { ...state, findings: kept };
    await putState(next);
    if (next.hash) await setIssueProperty(next).catch((e) => console.warn('property not set', state.issueKey, e.message));
  }
}

// ---------- benchmark ----------
export async function runBenchmark(cases, claims, score) {
  const held = {};
  const tokens = { input: 0, output: 0 };
  const failed = [];
  const add = (u) => { tokens.input += u?.input_tokens ?? u?.prompt_tokens ?? 0; tokens.output += u?.output_tokens ?? u?.completion_tokens ?? 0; };
  await eachLimit(cases, 5, async (c) => {
    if (failed.length >= 5) return; // the model is not answering; no point in trying the rest
    try {
      const a = await ask(c.text, claims);
      add(a.usage);
      held[c.id] = verifyFindings(a.raw, claims, c.text).filter(isOpen).map((f) => f.claimId);
      console.log('bench', c.id, JSON.stringify(a.raw));
    } catch (e) {
      failed.push({ id: c.id, error: e.message });
    }
  });
  const done = cases.filter((c) => held[c.id]);
  const keywords = Object.fromEntries(done.map((c) => [c.id, keywordBaseline(claims, c.text)]));
  return { at: new Date().toISOString(), model: MODEL, cases: done.length, of: cases.length, failed, tokens, benar: score(held, done), keywords: score(keywords, done) };
}
