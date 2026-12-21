// The tabs that mostly show things: work items, documents, questionnaire, audit trail, accuracy.
import React, { useEffect, useState } from 'react';
import {
  Box, Button, DynamicTable, EmptyState, FileCard, Heading, HorizontalBarChart, Inline, LineChart, Link, Lozenge, ProgressBar, SectionMessage, Select, Spinner, Stack, Strong, Text, TextArea, User, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { FlagExport, Objection, cell, head, money, panel, plural, saveFile, useAct } from './common.jsx';

// The full benchmark run on the Accuracy tab, recorded on the author's site: 4 of 34, 2 of 14, 1 of 7 and 8 of 19 findings were not in the labels.
const R = {
  at: '2026-12-21T01:30:00Z', model: 'claude-sonnet-5-5', falseAlarms: 'b03 (C18), q12 (P10), i10 (C07, a question held on a harmless change), i13 (C15), i17 (C01)',
  sample: { benar: { precision: 30 / 31, recall: 1, caught: 30, breaking: 30, held: 0, harmless: 30 }, keywords: { precision: 18 / 82, recall: 0.6, caught: 18, breaking: 30, held: 17, harmless: 30 } },
  real: { benar: { precision: 12 / 13, recall: 1, caught: 12, breaking: 12, held: 0, harmless: 12 }, keywords: { precision: 7 / 25, recall: 7 / 12, caught: 7, breaking: 12, held: 7, harmless: 12 } },
  independent: { at: '2026-12-21T00:20:00Z', benar: { precision: 11 / 14, recall: 1, caught: 10, breaking: 10, held: 1, harmless: 10 }, keywords: { precision: 10 / 52, recall: 10 / 11, caught: 9, breaking: 10, held: 8, harmless: 10 } },
  context: { at: '2026-12-21T00:21:00Z', benar: { precision: 6 / 6, recall: 1, caught: 6, breaking: 6, held: 0, harmless: 6 }, keywords: { precision: 4 / 21, recall: 4 / 6, caught: 4, breaking: 6, held: 3, harmless: 6 } },
};

const IMPACT = { major: 'removed', minor: 'moved', patch: 'success' };
const percent = (n) => `${Math.round(n * 100)}%`;

function Decision({ s, reload }) {
  if (s.open) {
    return (
      <Stack space="space.050">
        <Lozenge appearance="removed">{`${s.open} open`}</Lozenge>
        {s.overdue ? <Lozenge appearance="removed" isBold>{`Overdue: ${s.waitedDays} days`}</Lozenge> : null}
        {s.done ? <Lozenge appearance="removed" isBold>Already done</Lozenge> : null}
      </Stack>
    );
  }
  const [label, appearance] = s.status;
  return (
    <Stack space="space.050">
      <Lozenge appearance={appearance}>{label}</Lozenge>
      {(s.rollout?.steps || []).map((x) => <Text key={x.day} size="small">{`${x.day}: ${x.names ? x.names.join(', ') : plural(x.count, 'customer')}`}</Text>)}
      <Objection s={s} reload={reload} />
      <FlagExport flag={s.flag} />
    </Stack>
  );
}

export function WorkItems({ data, projects, reload }) {
  const [project, setProject] = useState(null);
  const [message, setMessage] = useState(null);
  const { busy, act, errorBox } = useAct();
  const byApps = data.items.some((s) => s.byApp); // a column that is empty everywhere only confuses
  // Where the money is: the yearly contract value signed on each promise that open work would make untrue.
  const stake = data.claims.filter((c) => ['threatened', 'at_risk'].includes(c.standing) && c.signedArr > 0)
    .sort((a, b) => b.signedArr - a.signedArr).slice(0, 8).reverse() // the chart draws the first row at the bottom
    .map((c) => ({ promise: `${c.source} ${c.section || ''}`.trim(), value: c.signedArr }));
  return (
    <Stack space="space.200">
      {errorBox}
      {stake.length > 1 ? <HorizontalBarChart data={stake} xAccessor="promise" yAccessor="value" title="Contract value per promise that open work would break, $ a year" height={60 + 40 * stake.length} /> : null}
      {data.items.length ? (
        <DynamicTable
          rowsPerPage={20}
          head={head(...['Work item', 'Impact', 'Promises', byApps ? 'Written by an app' : null, 'Customers', 'Contract value', 'Decision'].filter(Boolean))}
          rows={data.items.map((s) => ({
            key: s.issueKey,
            cells: [
              cell('i', <Link href={`/browse/${s.issueKey}`}>{`${s.issueKey} ${s.summary || ''}`}</Link>),
              cell('m', <Lozenge appearance={IMPACT[s.impact]}>{s.impact}</Lozenge>),
              cell('f', s.promises.join(', ')),
              byApps ? cell('a', s.byApp || '') : null,
              cell('c', String(s.total.count)),
              cell('v', money(s.total.arr)),
              cell('s', <Decision s={s} reload={reload} />),
            ].filter(Boolean),
          }))}
        />
      ) : <EmptyState header="No work item affects a promise yet" description="Benar checks every new and edited work item. Findings show up here." />}
      {data.isAdmin ? (
        <Stack space="space.100">
          <Heading size="small">Check work that is already open</Heading>
          <Text size="small" color="color.text.subtle">Benar checks work items when they are created or edited. This checks the 200 most recently updated open ones in a space now.</Text>
          <Inline space="space.100" alignBlock="center">
            <Box xcss={xcss({ width: '260px' })}><Select inputId="scan-space" placeholder="Space" options={projects} onChange={setProject} /></Box>
            <Button isDisabled={busy || !project} onClick={() => act(async () => { const r = await invoke('checkOpenWork', { projectKey: project.value }); setMessage(`Checking ${r.queued} work items in the background.`); })}>Check open work</Button>
          </Inline>
          {message ? <Text>{message}</Text> : null}
        </Stack>
      ) : null}
      <Text size="small" color="color.text.subtle">{'Search in Jira with: benarOpen > 0, benarImpact = "major" or benarShipAfter > now(). Before a release: fixVersion = "2.4" AND benarOpen > 0.'}</Text>
    </Stack>
  );
}

// Two promises that cannot both be kept. No work item is needed to break one of them.
function Contradictions({ data, reload, projects }) {
  const [project, setProject] = useState(null);
  const { busy, act, errorBox } = useAct();
  const found = data.conflicts;
  const name = (id) => { const c = data.claims.find((x) => x.id === id); return `${c.source} ${c.section || ''}`.trim(); };
  return (
    <Stack space="space.100">
      <Heading size="small">Promises that contradict each other</Heading>
      {errorBox}
      {found ? <Text size="small" color="color.text.subtle">{`${found.pairs.length ? `${found.pairs.length} to look at` : 'None found'}. Last looked ${new Date(found.at).toLocaleString()}.`}</Text> : null}
      {(found?.pairs || []).map((x) => (
        <Box key={`${x.a}${x.b}`} xcss={panel}>
          <Stack space="space.050">
            <Text><Strong>{name(x.a)}</Strong>{`: "${x.aQuote}"`}</Text>
            <Text><Strong>{name(x.b)}</Strong>{`: "${x.bQuote}"`}</Text>
            <Text>{[x.a, x.b].reduce((t, id) => t.split(id).join(name(id)), x.why)}</Text>
            {x.taskKey ? <Text size="small">Task <Link href={`/browse/${x.taskKey}`}>{x.taskKey}</Link></Text> : data.isAdmin ? (
              <Inline><Button spacing="compact" isDisabled={busy || !project} onClick={() => act(async () => { await invoke('resolveConflict', { a: x.a, b: x.b, projectKey: project.value }); await reload(); })}>Make a task to resolve it</Button></Inline>
            ) : null}
          </Stack>
        </Box>
      ))}
      {data.isAdmin && found?.pairs.some((x) => !x.taskKey) ? <Box xcss={xcss({ width: '260px' })}><Select inputId="conflict-space" placeholder="Space for tasks" options={projects} onChange={setProject} /></Box> : null}
      {data.isAdmin ? <Inline><Button isDisabled={busy || data.claims.length < 2} onClick={() => act(async () => { await invoke('findConflicts'); await reload(); })}>{busy ? 'Comparing every promise…' : 'Find contradictions'}</Button></Inline> : null}
    </Stack>
  );
}

export function Documents({ data, reload, projects }) {
  const { standing, history } = data;
  const points = history.map((h) => ({ day: h.day, score: h.score, series: 'All promises' }));
  return (
    <Stack space="space.300">
      <Text>{`${standing.score}% of promises hold: no open work conflicts with them and no change has been announced.`}</Text>
      <DynamicTable
        head={head('Document', 'Holds', '', 'Changing', 'At risk', 'Would break')}
        rows={standing.documents.map((d) => ({
          key: d.source,
          cells: [
            cell('s', d.source),
            cell('b', <ProgressBar ariaLabel={`${d.source}: ${d.holds} of ${d.total} promises hold`} value={d.holds / d.total} appearance={d.holds === d.total ? 'success' : 'default'} />),
            cell('p', `${d.holds} of ${d.total}`),
            cell('c', String(d.changing)),
            cell('r', String(d.at_risk)),
            cell('t', String(d.threatened)),
          ],
        }))}
      />
      <Contradictions data={data} reload={reload} projects={projects} />
      {points.length > 1
        ? <LineChart data={points} xAccessor="day" yAccessor="score" colorAccessor="series" title="Promises that hold, % per day" height={260} />
        : <Text size="small" color="color.text.subtle">Benar saves this score once a day. The history chart appears after two days.</Text>}
      <Text size="small" color="color.text.subtle">To show a document's status to its readers, add the "Benar promise status" macro to a Confluence page. It shows no work items and no customers.</Text>
    </Stack>
  );
}

// An answer sent to a customer is a promise. Admins record it, and Benar judges open work against it from then on.
function RecordAnswer({ a, data }) {
  const [own, setOwn] = useState('');
  const [customer, setCustomer] = useState(null);
  const [done, setDone] = useState(false);
  const { busy, act, errorBox } = useAct();
  if (!data.isAdmin) return null;
  if (done) return <Lozenge appearance="success">Recorded as a promise</Lozenge>;
  const answer = a.basis.length ? a.answer : own;
  return (
    <Stack space="space.100">
      {errorBox}
      {a.basis.length ? null : <TextArea aria-label="Your answer" placeholder="Write the answer you send. Once recorded, it is a promise Benar checks work against." defaultValue={own} onChange={(e) => setOwn(e.target.value)} />}
      <Inline space="space.100" alignBlock="center">
        <Box xcss={xcss({ width: '260px' })}><Select inputId={`answer-customer-${a.question.slice(0, 30).replace(/\W/g, '')}`} placeholder="Sent to (optional)" isClearable options={data.customers.map((c) => ({ label: c.name, value: c.id }))} onChange={setCustomer} /></Box>
        <Button isDisabled={busy || answer.trim().length < 8} onClick={() => act(async () => { await invoke('recordAnswer', { question: a.question, answer, customerId: customer?.value }); setDone(true); })}>Record as sent</Button>
      </Inline>
    </Stack>
  );
}

export function Questionnaire({ data }) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState(null);
  const { busy, act, errorBox } = useAct();
  return (
    <Stack space="space.200">
      <Text>Paste questions from a customer security questionnaire. Benar answers only from promises on record, cites each one, and warns when open work is about to change the answer.</Text>
      {errorBox}
      <TextArea aria-label="Questions" placeholder={'Where is customer data stored?\nDo you use our data to train AI models?'} defaultValue={text} onChange={(e) => setText(e.target.value)} />
      <Inline><Button appearance="primary" isDisabled={busy || text.trim().length < 8} onClick={() => act(async () => setAnswers(await invoke('answerQuestionnaire', { text })))}>{busy ? 'Answering…' : 'Answer'}</Button></Inline>
      {(answers || []).map((a, i) => (
        <Box key={`${i}${a.question}`} xcss={panel}>
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Text weight="semibold">{a.question}</Text>
              {/* How far the answer can be trusted, at a glance: on record, on record but about to change, or not on record. */}
              {a.basis.length ? <Lozenge appearance={a.changing.length ? 'moved' : 'success'}>{a.changing.length ? 'Open work may change it' : `On record · ${a.basis.length} ${a.basis.length === 1 ? 'promise' : 'promises'}`}</Lozenge> : null}
            </Inline>
            {a.basis.length ? <Text>{a.answer}</Text> : <Inline space="space.100" alignBlock="center"><Lozenge appearance="moved">No promise on record</Lozenge><Text>Ask the security team.</Text></Inline>}
            {a.basis.map((b) => <Text key={b.promise} size="small" color="color.text.subtle">{`${b.source}: "${b.promise}"`}</Text>)}
            {a.changing.length ? (
              <SectionMessage appearance="warning" title="This answer may stop being true">
                {a.changing.map((w) => <Text key={w.issueKey}><Link href={`/browse/${w.issueKey}`}>{`${w.issueKey} ${w.summary}`}</Link></Text>)}
              </SectionMessage>
            ) : null}
            <RecordAnswer a={a} data={data} />
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

// Benar seals the trail every day: a hash over the new entries and the previous seal. Keep a seal hash, and any later
// change to what it covers shows up here.
function Seal({ seal }) {
  const [result, setResult] = useState(null);
  const { busy, act, errorBox } = useAct();
  return (
    <Stack space="space.100">
      {errorBox}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Button isDisabled={busy} onClick={() => act(async () => setResult(await invoke('verifyAudit')))}>{busy ? 'Verifying…' : 'Seal and verify'}</Button>
        {result ? (result.ok
          ? <Lozenge appearance="success">{`Intact: ${result.covered} entries in ${result.seals} ${result.seals === 1 ? 'seal' : 'seals'}`}</Lozenge>
          : <Lozenge appearance="removed" isBold>{`Changed after the seal of ${new Date(result.brokenAt).toLocaleString()}`}</Lozenge>) : null}
      </Inline>
      {(result?.latest || seal) ? <Text size="small" color="color.text.subtle">{`Latest seal ${new Date((result?.latest || seal).at).toLocaleString()}: sha256 ${(result?.latest || seal).hash}. Keep this hash; the CSV ends with it.`}</Text> : null}
    </Stack>
  );
}

// The gate can watch before it holds: a team sees what it would refuse, in the trail below, before it refuses anything.
function GateMode({ initial, entries = [], onChange }) {
  const [mode, setMode] = useState(initial);
  const { busy, act, errorBox } = useAct();
  const set = (m) => act(async () => { setMode(await invoke('setGateMode', { mode: m })); onChange(); }); // the switch is in the trail at once
  // ponytail: counted from the entries this tab loaded (the latest ones); the CSV has all of them
  const week = entries.filter((e) => e.action === 'Gate in warn mode: let through' && Date.now() - new Date(e.at).getTime() < 7 * 86400000);
  const items = new Set(week.map((e) => e.issueKey)).size;
  return (
    <Stack space="space.100">
      {errorBox}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text weight="semibold">Workflow gate</Text>
        <Lozenge appearance={mode === 'warn' ? 'moved' : 'success'}>{mode === 'warn' ? 'Warn only' : 'Holds work'}</Lozenge>
        <Button spacing="compact" isDisabled={busy} onClick={() => set(mode === 'warn' ? 'hold' : 'warn')}>{mode === 'warn' ? 'Hold work again' : 'Switch to warn only'}</Button>
      </Inline>
      {week.length ? <Text>{`In the last 7 days the gate would have refused ${week.length} ${week.length === 1 ? 'transition' : 'transitions'} on ${items} ${items === 1 ? 'work item' : 'work items'}, and let them through (warn only, here or on a single promise).`}</Text> : null}
      <Text size="small" color="color.text.subtle">{mode === 'warn'
        ? 'The Benar promise gate lets every transition through and records here each one it would have refused. Findings and decisions work as before.'
        : 'The Benar promise gate refuses transitions while a promise is at stake. To try it on a team first, switch to warn only: nothing is held, and the trail shows what would have been.'}</Text>
    </Stack>
  );
}

export function Audit({ data }) {
  const [log, setLog] = useState(null);
  const { busy, act, errorBox } = useAct();
  // Loaded when the tab opens; Refresh shows what happened since, such as a move a person just tried in another tab.
  const load = () => act(async () => setLog(await invoke('auditView')));
  useEffect(() => { if (data.isAdmin) load(); }, []);
  if (!data.isAdmin) return <Text>Only Jira admins can see the audit trail.</Text>;
  if (!log) return <Stack>{errorBox || <Spinner label="Loading audit trail" />}</Stack>;
  return (
    <Stack space="space.200">
      <Text>Every finding, decision, customer notice and change to a promise: who, when, and the words that led to it. Benar only adds entries; it never edits or removes them.</Text>
      {errorBox}
      <GateMode initial={data.gateMode || 'hold'} entries={log.entries} onChange={load} />
      <SectionMessage appearance={data.graph ? 'success' : 'information'} title={data.graph ? 'Teamwork Graph: connected' : 'Teamwork Graph: not connected'}>
        <Text>{data.graph
          ? `${plural(data.graph.sent, 'promise')} sent${data.graph.at ? ` on ${new Date(data.graph.at).toLocaleString()}` : ''}${data.graph.rejected ? `, ${data.graph.rejected} refused (see the app logs)` : ''}. Rovo Search and Chat find them, linked to the work that would make them untrue.`
          : 'To make promises findable in Rovo Search and Chat, an organization admin opens Atlassian Administration → Connectors → Add connector and picks Benar customer promises. It needs Rovo on the site; Benar works the same without it.'}</Text>
      </SectionMessage>
      <Seal seal={log.seal} />
      <FileCard fileName={`benar-audit-${new Date().toISOString().slice(0, 10)}.csv`} fileType="text/csv" onDownload={async () => saveFile(`benar-audit-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([`﻿${await invoke('auditCsv')}`], { type: 'text/csv' }))} />
      <Inline><Button spacing="compact" appearance="subtle" isDisabled={busy} onClick={load}>{busy ? 'Refreshing…' : 'Refresh'}</Button></Inline>
      <DynamicTable
        rowsPerPage={20}
        emptyView="Nothing recorded yet."
        head={head('When', 'Who', 'What', 'Work item', 'Detail')}
        rows={log.entries.map((e, i) => ({
          key: `${e.at}${i}`,
          cells: [
            cell('t', new Date(e.at).toLocaleString()),
            cell('w', !e.actor || ['Benar', 'Jira'].includes(e.actor) ? e.actor || '' : <User accountId={e.actor} />),
            cell('a', e.action),
            cell('i', e.issueKey ? <Link href={`/browse/${e.issueKey}`}>{e.issueKey}</Link> : ''),
            cell('d', [e.source, e.detail, e.evidence].filter(Boolean).join(' · ')),
          ],
        }))}
      />
      {log.total > log.entries.length ? <Text size="small" color="color.text.subtle">{`Showing the latest ${log.entries.length} of ${log.total}. The CSV has all of them.`}</Text> : null}
    </Stack>
  );
}

export function Accuracy({ data, reload }) {
  const { busy, act, errorBox } = useAct();
  const b = data.bench;
  // A run that died (redeploy, timeout) must not spin forever.
  const running = b?.status === 'running' && Date.now() - new Date(b.startedAt).getTime() < 12 * 60 * 1000;
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(reload, 6000);
    return () => clearInterval(t);
  }, [running]);
  const row = (name, s) => ({ key: name, cells: [cell('n', name), cell('p', percent(s.precision)), cell('r', percent(s.recall)), cell('c', `${s.caught} of ${s.breaking}`), cell('h', `${s.held} of ${s.harmless}`)] });
  const run = (full) => act(async () => { await invoke('runBenchmark', { full }); await reload(); });
  const sets = b?.benar && b.real ? [b, b.real, ...(b.context ? [b.context] : []), ...(b.independent ? [b.independent] : [])] : [];
  const both = (k) => sets.reduce((n, x) => n + x.benar[k], 0);
  const live = sets.length ? { of: sets.reduce((n, x) => n + x.of, 0), failed: sets.reduce((n, x) => n + x.failed.length, 0), caught: both('caught'), breaking: both('breaking'), held: both('held'), harmless: both('harmless') } : null;
  return (
    <Stack space="space.200">
      <Text>Planned changes with known answers. Half affect a promise; half are harmless, and half of those are in the same area as one. The labels were written before the model first ran.</Text>
      <Text>Set 1: 60 changes against the 18 sample promises. Set 2: 24 invented changes against 12 real promises, copied from the public policies of 37signals (CC BY 4.0). Set 3: 12 changes whose plan is spread over comments and subtasks, or written in Indonesian. Set 4: 20 changes written by a separate AI agent that saw only the 18 sample promises, never Benar's code, prompts or other cases.</Text>
      {errorBox}
      <DynamicTable head={head('Method', 'Precision', 'Recall', 'Risky changes caught', 'Harmless changes held up')} rows={[row('Set 1: Benar', R.sample.benar), row('Set 1: keyword search', R.sample.keywords), row('Set 2: Benar', R.real.benar), row('Set 2: keyword search', R.real.keywords), row('Set 3: Benar', R.context.benar), row('Set 3: keyword search', R.context.keywords), row('Set 4: Benar', R.independent.benar), row('Set 4: keyword search', R.independent.keywords)]} />
      <Text size="small" color="color.text.subtle">{`Recorded on ${new Date(R.at).toLocaleDateString()} with ${R.model}, 116 of 116 cases. Missed: none. Promises named that the labels do not list: ${R.falseAlarms}. On 18 December, two more AI agents judged set 4's findings blind and found i13 C15 and i17 C01 real. The instructions were tightened on 21 December from the patterns in that review, so sets 1 to 4 are not blind to the change; sets 5 and 6 measure it.`}</Text>
      <Text size="small" color="color.text.subtle">Set 5, 20 December: 8 changes, 5 of which name a region, vendor or TLS version they say they are not using. Benar held none of those 5 and caught 3 of the 3 that still use one (100% precision); keyword search held 4 of the 5. Set 6, 21 December: 24 more changes by a separate agent that saw only the promise texts. Benar caught 12 of 12 and held 1 of 12 (Mailjet in Paris, with a question), 93% precision; keyword search held 9 of 12.</Text>
      <Text size="small" color="color.text.subtle">Also measured in development: a security questionnaire of 60 questions written by two separate agents (36 of 36 answered from the right promises, 24 of 24 refused), and safe versions for all 58 risky changes (48 clean after two checks, 9 still conflicting and shown as such, 1 with no suggestion because nothing of its goal could survive). Details are in the repository, docs/more-benchmarks.md.</Text>
      {data.isAdmin ? (
        <Stack space="space.150">
          <Heading size="small">Try it live</Heading>
          {live ? <Text>{`${live.of} random cases on this site, ${new Date(b.at).toLocaleString()}: caught ${live.caught} of ${live.breaking} risky changes, held up ${live.held} of ${live.harmless} harmless ones.${live.failed ? ` No usable model answer for ${live.failed}; in Jira such a work item stays blocked until it is checked again.` : ''}`}</Text> : null}
          <Inline space="space.100" alignBlock="center">
            <Button isDisabled={busy || running} onClick={() => run(false)}>Try 12 random cases</Button>
            {data.dev ? <Button appearance="subtle" isDisabled={busy || running} onClick={() => run(true)}>Run all 116 (development only)</Button> : null}
            {running ? <Spinner size="small" /> : null}
          </Inline>
          {data.dev ? (
            <Inline space="space.100">
              {['1a', '1b', '2', '3', '4'].map((n) => <Button key={n} appearance="subtle" isDisabled={busy} onClick={() => act(() => invoke('runBenchmark', { kind: `safe-${n}` }))}>{`Safe versions, set ${n}`}</Button>)}
              <Button appearance="subtle" isDisabled={busy} onClick={() => act(() => invoke('runBenchmark', { kind: 'questions' }))}>Questionnaire set</Button>
              {['1', '2', '3', '4'].map((n) => <Button key={`set-${n}`} appearance="subtle" isDisabled={busy} onClick={() => act(() => invoke('runBenchmark', { kind: `set-${n}` }))}>{`Set ${n} alone`}</Button>)}
              <Button appearance="subtle" isDisabled={busy} onClick={() => act(() => invoke('runBenchmark', { kind: 'negated' }))}>Set 5: said not to</Button>
              <Button appearance="subtle" isDisabled={busy} onClick={() => act(() => invoke('runBenchmark', { kind: 'blind2' }))}>Set 6: second blind set</Button>
            </Inline>
          ) : null}
          <Text size="small" color="color.text.subtle">Forge limits how much AI an app can use per hour, shared by every site that has it installed. A full run would use most of that, so the random cases run once an hour per site.</Text>
        </Stack>
      ) : null}
    </Stack>
  );
}
