import api, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { chat } from '@forge/llm';
import { createHash } from 'node:crypto';
import { MODEL, buildMessages, parseFindings, verifyFindings, exposure, isOpen, adfToText } from './check.js';
import { SAMPLE_CLAIMS, SAMPLE_CUSTOMERS, SAMPLE_ISSUES } from './sample.js';

export const GENERATED_LABEL = 'benar-generated';
const DAILY_CHECK_LIMIT = 300; // ponytail: per-site cost guard on Forge LLM calls; raise or move to settings if real teams hit it

// ---------- storage ----------
async function listByPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results.map((r) => r.value));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

export const listClaims = async () => (await listByPrefix('claim:')).sort((a, b) => a.id.localeCompare(b.id));
export const listCustomers = async () => (await listByPrefix('customer:')).sort((a, b) => (b.arr || 0) - (a.arr || 0));
export const getState = (issueKey) => kvs.get(`finding:${issueKey}`);
const claimsVersion = async () => (await kvs.get('meta:claimsVersion')) || 0;
const bumpClaimsVersion = async () => kvs.set('meta:claimsVersion', (await claimsVersion()) + 1);

export async function saveClaim(claim) {
  const id = claim.id || `C${Date.now().toString(36).toUpperCase()}`;
  const clean = {
    id,
    text: String(claim.text || '').trim(),
    source: String(claim.source || '').trim(),
    section: String(claim.section || '').trim(),
    topic: String(claim.topic || '').trim(),
    keywords: claim.keywords || [],
    status: claim.status || 'active',
  };
  if (!clean.text || !clean.source) throw new Error('A promise needs its text and the document it comes from.');
  await kvs.set(`claim:${id}`, clean);
  await bumpClaimsVersion();
  return clean;
}

export async function deleteClaim(id) {
  await kvs.delete(`claim:${id}`);
  await bumpClaimsVersion();
}

export async function saveCustomer(c) {
  const id = c.id || `K${Date.now().toString(36).toUpperCase()}`;
  const clean = { id, name: String(c.name || '').trim(), arr: Number(c.arr) || 0, noticeDays: Number(c.noticeDays) || 0, documents: c.documents || [] };
  if (!clean.name) throw new Error('A customer needs a name.');
  await kvs.set(`customer:${id}`, clean);
  return clean;
}

export async function useCheckBudget() {
  const key = `usage:${new Date().toISOString().slice(0, 10)}`;
  const used = (await kvs.get(key)) || 0; // ponytail: not atomic; a few extra checks under concurrency is fine for a cost guard
  if (used >= DAILY_CHECK_LIMIT) return false;
  await kvs.set(key, used + 1, { ttl: { value: 3, unit: 'DAYS' } });
  return true;
}

// ---------- Jira ----------
async function jira(path, opts = {}, as = 'app') {
  const client = as === 'user' ? api.asUser() : api.asApp();
  const res = await client.requestJira(path, { headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, ...opts });
  if (!res.ok) throw new Error(`Jira ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.text(); // PUT property answers 200/201 with an empty body
  return body ? JSON.parse(body) : null;
}

// ---------- permissions, always checked as the calling user ----------
async function userHas(permission, issueKey) {
  const q = new URLSearchParams({ permissions: permission, ...(issueKey ? { issueKey } : {}) });
  const r = await jira(route`/rest/api/3/mypermissions?${q}`, {}, 'user');
  return Boolean(r.permissions?.[permission]?.havePermission);
}
export const isAdmin = () => userHas('ADMINISTER');
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Only Jira admins can change promises, customers and sample data.');
}
export async function requireIssue(issueKey, permission = 'BROWSE_PROJECTS') {
  if (!issueKey || !(await userHas(permission, issueKey).catch(() => false))) throw new Error('You do not have access to this work item.');
}

export async function readIssue(issueKey) {
  const i = await jira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,project`);
  return {
    key: i.key,
    projectKey: i.fields.project.key,
    labels: i.fields.labels || [],
    summary: i.fields.summary || '',
    text: `${i.fields.summary || ''}\n\n${adfToText(i.fields.description)}`.trim(),
  };
}

// Text changed and a check is queued: the gate stays closed until that check completes.
export async function markPending(issueKey) {
  await jira(route`/rest/api/3/issue/${issueKey}/properties/benar`, { method: 'PUT', body: JSON.stringify({ open: 0, pending: true }) });
}

async function setIssueProperty(issueKey, state) {
  const open = state.findings.filter(isOpen).length;
  await jira(route`/rest/api/3/issue/${issueKey}/properties/benar`, { method: 'PUT', body: JSON.stringify({ open, checkedAt: state.checkedAt }) });
}

const adf = (blocks) => ({ type: 'doc', version: 1, content: blocks });
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const bullets = (items) => ({ type: 'bulletList', content: items.map((t) => ({ type: 'listItem', content: [para(t)] })) });

async function createLinkedTask(source, summary, blocks) {
  const types = await jira(route`/rest/api/3/issue/createmeta/${source.projectKey}/issuetypes`, {}, 'user');
  const list = types.issueTypes || types.values || [];
  const type = list.find((t) => t.name === 'Task') || list.find((t) => !t.subtask);
  const created = await jira(
    route`/rest/api/3/issue`,
    { method: 'POST', body: JSON.stringify({ fields: { project: { key: source.projectKey }, issuetype: { id: type.id }, summary: summary.slice(0, 250), description: adf(blocks), labels: [GENERATED_LABEL] } }) },
    'user',
  );
  try {
    await jira(route`/rest/api/3/issueLink`, { method: 'POST', body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key: created.key }, outwardIssue: { key: source.key } }) }, 'user');
  } catch (e) {
    console.warn('link failed', e.message);
  }
  return created.key;
}

// ---------- checking ----------
export async function judge(changeText, claims) {
  const res = await chat({ model: MODEL, messages: buildMessages(claims, changeText), max_completion_tokens: 2000 });
  return { findings: verifyFindings(parseFindings(res.choices?.[0]?.message?.content), claims, changeText), usage: res.usage || null };
}

export function withExposure(findings, claims, customers) {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const rows = findings.map((f) => ({ ...f, claim: byId.get(f.claimId), exposure: exposure([f.claimId], claims, customers) }));
  return { findings: rows, total: exposure(rows.filter(isOpen).map((f) => f.claimId), claims, customers) };
}

const textHash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export async function checkIssue(issueKey, { force = false } = {}) {
  const issue = await readIssue(issueKey);
  if (issue.labels.includes(GENERATED_LABEL)) return getState(issueKey);
  const claims = (await listClaims()).filter((c) => c.status !== 'retired');
  const prev = await getState(issueKey);
  const hash = textHash(issue.text);
  const version = await claimsVersion();
  if (!force && prev && prev.hash === hash && prev.claimsVersion === version) return prev;

  let state = { issueKey, summary: issue.summary, hash, claimsVersion: version, checkedAt: new Date().toISOString(), model: MODEL, findings: [] };
  if (!claims.length) {
    state.note = 'No promises yet. Add them on the Benar page.';
  } else if (!(await useCheckBudget())) {
    state = { ...(prev || state), hash: null, note: `Daily check limit (${DAILY_CHECK_LIMIT}) reached; checks resume tomorrow. The workflow gate stays closed until this work item is checked.` };
    await kvs.set(`finding:${issueKey}`, state);
    return state; // issue property keeps pending: true
  } else {
    const { findings, usage } = await judge(issue.text, claims);
    const claimText = new Map(claims.map((c) => [c.id, c.text]));
    const stillValid = (d, claimId) => d && d.hash === hash && d.claimText === claimText.get(claimId);
    const decided = new Map((prev?.findings || []).filter((f) => stillValid(f.decision, f.claimId)).map((f) => [f.claimId, f.decision]));
    state.findings = findings.map((f) => (decided.has(f.claimId) ? { ...f, decision: decided.get(f.claimId) } : f));
    state.usage = usage;
  }
  await kvs.set(`finding:${issueKey}`, state);
  // Edited again while we were checking: leave the gate pending for the queued re-check.
  if (textHash((await readIssue(issueKey)).text) === hash) await setIssueProperty(issueKey, state);
  return state;
}

// Decisions apply to one version of the text; refuse them if the work item changed since its check.
async function freshState(issueKey) {
  const [state, issue] = await Promise.all([getState(issueKey), readIssue(issueKey)]);
  if (!state || !state.hash || state.hash !== textHash(issue.text)) throw new Error('This work item changed since its last check. Wait for the new check, or select Check again.');
  return { state, issue };
}

// Write a decision only if nothing moved underneath it: same text, same check.
async function saveDecisionState(issueKey, state) {
  const [now, issue] = await Promise.all([getState(issueKey), readIssue(issueKey)]);
  if (!now || now.checkedAt !== state.checkedAt || textHash(issue.text) !== state.hash) {
    throw new Error('This work item was edited or re-checked meanwhile. Reload the panel and decide again.');
  }
  await kvs.set(`finding:${issueKey}`, state);
  await setIssueProperty(issueKey, state);
}

// The panel and Rovo only need totals; customer names stay on the admin-only Benar page.
const hideNames = ({ customers: _hidden, ...rest }) => rest;

export async function issueView(issueKey) {
  const [state, claims, customers] = await Promise.all([getState(issueKey), listClaims(), listCustomers()]);
  if (!state) return { issueKey, pending: true, claimCount: claims.length };
  const { findings, total } = withExposure(state.findings, claims, customers);
  return { ...state, findings: findings.map((f) => ({ ...f, exposure: hideNames(f.exposure) })), total: hideNames(total), claimCount: claims.length };
}

// ---------- decisions ----------
const DECISIONS = {
  redesign: 'Change the design so the promise stays true',
  notify: 'Notify customers before shipping',
  revise: 'Revise the promise',
  not_affected: 'Not affected',
};

export async function decide(issueKey, claimId, type, note, accountId, callerIsAdmin = false) {
  if (!DECISIONS[type]) throw new Error('Unknown decision');
  if (type === 'not_affected' && !String(note || '').trim()) throw new Error('Say why the promise is not affected.');
  const { state, issue } = await freshState(issueKey);
  const f = state.findings.find((x) => x.claimId === claimId);
  if (!f) throw new Error('Finding not found; re-run the check.');
  const [claims, customers] = await Promise.all([listClaims(), listCustomers()]);
  const claim = claims.find((c) => c.id === claimId);
  const exp = exposure([claimId], claims, customers);
  let taskKey;
  if (type === 'notify') {
    taskKey = await createLinkedTask(issue, `Notify ${exp.count} customers before ${issue.key}: ${claim.source} ${claim.section}`, [
      para(`${issue.key} would change this promise: "${claim.text}" (${claim.source} ${claim.section}).`),
      para(`Longest notice period: ${exp.noticeDays} days. ${issue.key} should not ship before the notice period ends.`),
      ...(callerIsAdmin
        ? [para('Customers to notify:'), bullets(exp.customers.map((c) => `${c.name} (notice ${c.noticeDays} days)`))]
        : [para(`${exp.count} customers signed ${claim.source}. A Jira admin can see who they are on the Benar page.`)]),
      para(`Draft notice: "We plan a change that affects ${claim.source} ${claim.section}. ${f.why} We will make this change no earlier than ${exp.noticeDays} days from this notice. Reply to this message with any questions or objections."`),
    ]);
  }
  if (type === 'revise') {
    taskKey = await createLinkedTask(issue, `Revise ${claim.source} ${claim.section} for ${issue.key}`, [
      para(`Current wording: "${claim.text}"`),
      para(`Why it needs revising: ${f.why}`),
      para(`${exp.count} customers signed ${claim.source}. Check whether the new wording needs their agreement.`),
    ]);
    await saveClaim({ ...claim, status: 'revising' });
  }
  f.decision = { type, label: DECISIONS[type], note: String(note || ''), by: accountId, at: new Date().toISOString(), taskKey, hash: state.hash, claimText: claim.text };
  await saveDecisionState(issueKey, state);
  return issueView(issueKey);
}

export async function reopen(issueKey, claimId) {
  const { state } = await freshState(issueKey);
  const f = state.findings.find((x) => x.claimId === claimId);
  if (!f) throw new Error('Finding not found; re-run the check.');
  delete f.decision;
  await saveDecisionState(issueKey, state);
  return issueView(issueKey);
}

// ---------- register page ----------
async function browsableProjects(projectKeys) {
  const ok = new Set();
  for (let i = 0; i < projectKeys.length; i += 50) {
    const q = new URLSearchParams(projectKeys.slice(i, i + 50).map((k) => ['keys', k]));
    q.set('maxResults', '50');
    const r = await jira(route`/rest/api/3/project/search?${q}`, {}, 'user');
    for (const p of r.values || []) ok.add(p.key);
  }
  return ok;
}

export async function registerView() {
  const [claims, customers, allStates, admin] = await Promise.all([listClaims(), listCustomers(), listByPrefix('finding:'), isAdmin()]);
  // ponytail: project-level visibility; add issue-security-level checks if a site uses them
  const projectOf = (key) => key.slice(0, key.lastIndexOf('-'));
  const visible = await browsableProjects([...new Set(allStates.map((s) => projectOf(s.issueKey)))]);
  const states = allStates.filter((s) => visible.has(projectOf(s.issueKey)));
  const items = states
    .map((s) => ({ issueKey: s.issueKey, summary: s.summary, checkedAt: s.checkedAt, ...withExposure(s.findings, claims, customers) }))
    .filter((s) => s.findings.length)
    .sort((a, b) => b.total.arr - a.total.arr);
  const openIds = [...new Set(items.flatMap((s) => s.findings.filter(isOpen).map((f) => f.claimId)))];
  const usedToday = (await kvs.get(`usage:${new Date().toISOString().slice(0, 10)}`)) || 0;
  const atRisk = exposure(openIds, claims, customers);
  if (admin) return { claims, customers, isAdmin: true, items, atRisk, usedToday, limit: DAILY_CHECK_LIMIT };
  // Non-admins see totals, not which customers signed what.
  const totals = ({ customers: _hidden, ...rest }) => rest;
  const redacted = items.map((s) => ({ ...s, total: totals(s.total), findings: s.findings.map((f) => ({ ...f, exposure: totals(f.exposure) })) }));
  return { claims, customers: [], isAdmin: false, items: redacted, atRisk: totals(atRisk), usedToday, limit: DAILY_CHECK_LIMIT };
}

export async function listProjects() {
  const r = await jira(route`/rest/api/3/project/search?maxResults=50&orderBy=name`, {}, 'user');
  return r.values.map((p) => ({ key: p.key, name: p.name }));
}

export async function loadSample(projectKey) {
  for (const c of SAMPLE_CLAIMS) await kvs.set(`claim:${c.id}`, { ...c, status: 'active' });
  for (const c of SAMPLE_CUSTOMERS) await kvs.set(`customer:${c.id}`, c);
  await bumpClaimsVersion();
  const keys = [];
  if (projectKey) {
    const types = await jira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`, {}, 'user');
    const list = types.issueTypes || types.values || [];
    const type = list.find((t) => t.name === 'Task') || list.find((t) => !t.subtask);
    for (const s of SAMPLE_ISSUES) {
      const created = await jira(
        route`/rest/api/3/issue`,
        { method: 'POST', body: JSON.stringify({ fields: { project: { key: projectKey }, issuetype: { id: type.id }, summary: s.summary, description: adf([para(s.description)]) } }) },
        'user',
      );
      keys.push(created.key);
    }
  }
  return keys;
}

export async function removeSample() {
  for (const c of SAMPLE_CLAIMS) await kvs.delete(`claim:${c.id}`);
  for (const c of SAMPLE_CUSTOMERS) await kvs.delete(`customer:${c.id}`);
  await bumpClaimsVersion();
}

// Paste a contract, DPA or trust page: the model proposes promises, a person approves each one.
export async function extractClaims(text, source) {
  if (!(await useCheckBudget())) throw new Error('Daily limit reached.');
  const res = await chat({
    model: MODEL,
    max_completion_tokens: 3000,
    messages: [
      { role: 'system', content: 'Extract every concrete, checkable promise a software company makes to its customers (where data lives, who can access it, retention, encryption, subprocessors, notice periods, AI use, availability). Copy each promise verbatim from the text. Skip marketing and vague statements. Reply with JSON only: {"claims":[{"text":"verbatim","section":"heading or clause number if any","topic":"2-3 words"}]}' },
      { role: 'user', content: String(text).slice(0, 60000) },
    ],
  });
  const raw = res.choices?.[0]?.message?.content;
  const s = Array.isArray(raw) ? raw.map((p) => p.text || '').join('') : String(raw || '');
  try {
    const parsed = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
    const norm = (x) => x.toLowerCase().replace(/\s+/g, ' ');
    return (parsed.claims || []).filter((c) => norm(text).includes(norm(c.text || ''))).map((c) => ({ ...c, source }));
  } catch {
    return [];
  }
}
