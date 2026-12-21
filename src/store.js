// Storage, Jira access, permissions and the audit trail.
import api, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { createHash, randomUUID } from 'node:crypto';
import { adfToText, gateProperty, commentBody } from './check.js';

const GENERATED_LABEL = 'benar-generated'; // for people to filter on; anyone can add a label, so code never trusts it
export const DAILY_CHECK_LIMIT = 300; // ponytail: per-site cost guard on Forge LLM calls; raise or move to settings if real teams hit it

// ---------- storage ----------
export async function entriesByPrefix(prefix, max = Infinity) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results);
    cursor = page.nextCursor;
  } while (cursor && out.length < max);
  return out;
}
const listByPrefix = async (prefix, max) => (await entriesByPrefix(prefix, max)).map((r) => r.value);

export const listClaims = async () => (await listByPrefix('claim:')).sort((a, b) => a.id.localeCompare(b.id));
export const listCustomers = async () => (await listByPrefix('customer:')).sort((a, b) => (b.arr || 0) - (a.arr || 0));
export const listStates = () => listByPrefix('finding:');
export const getState = (issueKey) => kvs.get(`finding:${issueKey}`);
export const putState = (state) => kvs.set(`finding:${state.issueKey}`, state);
export const claimsVersion = async () => (await kvs.get('meta:claimsVersion')) || 0;
export const bumpClaimsVersion = async () => kvs.set('meta:claimsVersion', (await claimsVersion()) + 1);
export const newId = (prefix) => `${prefix}${Date.now().toString(36).toUpperCase()}${randomUUID().slice(0, 2).toUpperCase()}`;
export const textHash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
export const today = () => new Date().toISOString().slice(0, 10);

// One key per check instead of one counter, so checks that run at the same time are all counted.
const usageKey = () => `usage:${today()}:`;
export const usedToday = async () => (await entriesByPrefix(usageKey(), DAILY_CHECK_LIMIT)).length;
// Checks that failed today, for the Benar page. One key, replaced each day.
// ponytail: read-modify-write, so two failures at the same moment can keep only one; fine for a health line.
export async function noteFailure(issueKey, message) {
  const was = await kvs.get('meta:failures');
  const now = was?.day === today() ? was : { day: today(), items: {} };
  now.items[issueKey] = String(message || '').slice(0, 200);
  await kvs.set('meta:failures', now);
}
export async function clearFailure(issueKey) {
  const was = await kvs.get('meta:failures');
  if (was?.items?.[issueKey] === undefined) return;
  delete was.items[issueKey];
  await kvs.set('meta:failures', was);
}
export const failuresToday = async () => { const f = await kvs.get('meta:failures'); return f?.day === today() ? f.items : {}; };
// Checks that are not about a work item (Rovo, MCP, pasted questionnaires) come from the same daily budget that holds
// new work items once it runs out, so one person may use a tenth of it a day.
// ponytail: read-modify-write; two calls at the same instant can both pass, which only bends the cap by one.
export const PERSON_DAILY_LIMIT = Math.floor(DAILY_CHECK_LIMIT / 10);
export async function usePersonBudget(accountId) {
  if (!accountId) return true; // no caller named: the site's budget alone applies, rather than one shared bucket for everyone
  const key = `ucap:${today()}:${accountId}`;
  const n = (await kvs.get(key)) || 0;
  if (n >= PERSON_DAILY_LIMIT) return false;
  await kvs.set(key, n + 1, { ttl: { value: 2, unit: 'DAYS' } });
  return true;
}
export async function useCheckBudget() {
  if ((await usedToday()) >= DAILY_CHECK_LIMIT) return false;
  await kvs.set(`${usageKey()}${randomUUID()}`, 1, { ttl: { value: 3, unit: 'DAYS' } });
  return true;
}

// ---------- audit trail: append only, nothing in the app edits or deletes entries ----------
export async function audit(entry) {
  const at = new Date().toISOString();
  await kvs.set(`audit:${at}:${randomUUID().slice(0, 8)}`, { at, ...entry });
}
export const listAudit = async () => (await listByPrefix('audit:')).sort((a, b) => b.at.localeCompare(a.at));

// ---------- product APIs ----------
async function call(product, path, opts, as) {
  const client = as === 'user' ? api.asUser() : api.asApp();
  const res = await client[product === 'Confluence' ? 'requestConfluence' : 'requestJira'](path, { headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, ...opts });
  if (!res.ok) throw new Error(`${product} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.text(); // PUT property answers 200/201 with an empty body
  return body ? JSON.parse(body) : null;
}
export const jira = (path, opts = {}, as = 'app') => call('Jira', path, opts, as);
export const confluence = (path, opts = {}, as = 'app') => call('Confluence', path, opts, as);

// ---------- permissions, always checked as the calling user ----------
async function userHas(permission, issueKey) {
  const q = new URLSearchParams({ permissions: permission, ...(issueKey ? { issueKey } : {}) });
  const r = await jira(route`/rest/api/3/mypermissions?${q}`, {}, 'user');
  return Boolean(r.permissions?.[permission]?.havePermission);
}
export const isAdmin = () => userHas('ADMINISTER');
export async function requireJiraUser() {
  if (!(await userHas('BROWSE_PROJECTS'))) throw new Error('You need access to Jira to choose a document.');
}
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Only Jira admins can change promises, customers and sample data.');
}
export async function requireIssue(issueKey, permission = 'BROWSE_PROJECTS') {
  if (!issueKey || !(await userHas(permission, issueKey).catch(() => false))) throw new Error('You do not have access to this work item.');
}

// Status and summary of the work items the caller may see. Jira leaves out the rest, issue security included.
export async function fetchIssues(keys, as = 'user') {
  const found = new Map();
  // 100 work items a request, five requests at a time: a few thousand work items still load well within a resolver's time.
  for (let i = 0; i < keys.length; i += 500) {
    const pages = await Promise.all([0, 100, 200, 300, 400].filter((o) => i + o < keys.length).map((o) => jira(route`/rest/api/3/issue/bulkfetch`, { method: 'POST', body: JSON.stringify({ issueIdsOrKeys: keys.slice(i + o, i + o + 100), fields: ['summary', 'status', 'statuscategorychangedate'] }) }, as)));
    for (const r of pages) for (const x of r.issues || []) found.set(x.key, { id: x.id, summary: x.fields.summary, status: x.fields.status?.name, done: x.fields.status?.statusCategory?.key === 'done', doneAt: x.fields.statuscategorychangedate || null });
  }
  return found;
}

// ---------- work items ----------
export async function readIssue(issueKey) {
  const i = await jira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,project,duedate,created`);
  return {
    key: i.key,
    projectKey: i.fields.project.key,
    duedate: i.fields.duedate || null,
    created: i.fields.created,
    description: i.fields.description || null,
    summary: i.fields.summary || '',
    text: `${i.fields.summary || ''}\n\n${adfToText(i.fields.description)}`.trim(),
  };
}

// What people said since the text last changed: "let's use the US bucket after all" is a plan change too. Editing the
// text starts over. Restricted comments never reach the app, and the filter keeps it that way if that changes.
// Comments by other apps are read: Automation for Jira and agents that write as an app put plans there too. Only Benar's own comments are
// left out, since they quote the conflicting words. If Benar cannot tell which account is its own, it reads no app's.
let selfId;
async function ownAccountId() {
  if (selfId) return selfId;
  selfId = (await kvs.get('meta:self')) || (await jira(route`/rest/api/3/myself`).catch(() => null))?.accountId || null;
  if (selfId) await kvs.set('meta:self', selfId);
  return selfId;
}
const commentBy = (c) => (c.author?.accountType === 'app' ? `[Comment by an app or agent (${String(c.author.displayName || 'unnamed').replace(/[()[\]]/g, '')})]` : '[Comment]');
export async function readComments(issueKey, since) {
  const [r, self] = await Promise.all([jira(route`/rest/api/3/issue/${issueKey}/comment?orderBy=-created&maxResults=50`), ownAccountId()]);
  return (r.comments || [])
    .filter((c) => !c.visibility && (self ? c.author?.accountId !== self : c.author?.accountType !== 'app') && new Date(c.created) > new Date(since || 0))
    .reverse()
    .map((c) => [commentBy(c), commentBody(adfToText(c.body))])
    .filter(([, text]) => text)
    .map(([by, text]) => `${by} ${text}`)
    .join('\n\n')
    .slice(-6000);
}
// Who wrote a work item edit, when it was an app or agent: its name, else null.
export async function appEditor(accountId) {
  if (!accountId) return null;
  const u = await jira(route`/rest/api/3/user?accountId=${accountId}`).catch(() => null);
  return u?.accountType === 'app' ? u.displayName || 'an app' : null;
}

// Subtasks say more about the plan. Like comments, they can add a finding, never clear one. They share the parent's
// security level, so whoever sees the finding may see them. Linked Confluence pages are left out on purpose: their
// readers are not the work item's readers, and a finding would quote them.
// ponytail: read when the work item itself is checked; editing only a subtask waits for the next check
export async function readContext(issueKey) {
  const i = await jira(route`/rest/api/3/issue/${issueKey}?fields=subtasks`);
  const subtasks = (i.fields.subtasks || []).slice(0, 30).map((x) => `- ${x.fields?.summary || ''}`);
  return subtasks.length ? `Subtasks:\n${subtasks.join('\n')}` : '';
}
// What else was said about the plan, as the model reads it after the work item's own text.
export const planTalk = (comments, context) => [comments && `Comments since then, oldest first. A later comment can change the plan above:\n${comments}`, context && `More about this plan:\n${context}`].filter(Boolean).join('\n\n');

const putProperty = (issueKey, value) => jira(route`/rest/api/3/issue/${issueKey}/properties/benar`, { method: 'PUT', body: JSON.stringify(value) });
// Text changed and a check is queued: the gate stays closed until that check completes.
// The `queued:` key is Benar's own record of it: the gate reads that, never the property, which anyone who can edit may change.
export const markPending = async (issueKey) => {
  await kvs.set(`queued:${issueKey}`, true);
  await putProperty(issueKey, { open: 0, pending: true });
};
export const setIssueProperty = (state) => putProperty(state.issueKey, gateProperty(state));

export const adf = (blocks) => ({ type: 'doc', version: 1, content: blocks });
export const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

async function taskType(projectKey) {
  const types = await jira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`, {}, 'user');
  const list = types.issueTypes || types.values || [];
  return list.find((t) => t.name === 'Task') || list.find((t) => !t.subtask);
}

export async function createIssue(projectKey, summary, blocks, extra = {}) {
  const type = await taskType(projectKey);
  const post = (fields) => jira(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields }) }, 'user');
  const fields = { project: { key: projectKey }, issuetype: { id: type.id }, summary: summary.slice(0, 250), description: adf(blocks) };
  try {
    return (await post({ ...fields, ...extra })).key;
  } catch (e) {
    if (!extra.assignee) throw e;
    const { assignee: _drop, ...rest } = extra; // the owner may not be assignable in this space
    return (await post({ ...fields, ...rest })).key;
  }
}

// Tasks Benar made itself are never held, even after someone edits the draft notice in them.
export const isGenerated = async (issueKey) => Boolean(await kvs.get(`generated:${issueKey}`));

export async function createLinkedTask(source, summary, blocks, owner) {
  const key = await createIssue(source.projectKey, summary, blocks, { labels: [GENERATED_LABEL], ...(owner ? { assignee: { id: owner } } : {}) });
  await kvs.set(`generated:${key}`, { parent: source.key });
  try {
    await jira(route`/rest/api/3/issueLink`, { method: 'POST', body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key }, outwardIssue: { key: source.key } }) }, 'user');
  } catch (e) {
    console.warn('link failed', e.message);
  }
  return key;
}
