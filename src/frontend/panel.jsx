import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, ButtonGroup, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Strong, Text, TextArea, User, xcss } from '@forge/react';
import { invoke, view as jiraView } from '@forge/bridge';
import { Objection, plural } from './common.jsx';

const money = (n) => (n == null ? 'hidden' : `$${Math.round(n).toLocaleString('en-US')}`);
// The contract value of fewer than 3 customers is left out for people who may not see their names.
const worth = (n, what = ' annual contract value') => (n == null ? '' : ` · ${money(n)}${what}`);
const VERDICT = {
  breaks: { label: 'Breaks a promise', appearance: 'removed' },
  at_risk: { label: 'At risk', appearance: 'moved' },
  unsure: { label: 'Unsure', appearance: 'default' },
};
const IMPACT = {
  major: { label: 'Major: breaks a promise', appearance: 'removed' },
  minor: { label: 'Minor: may break a promise', appearance: 'moved' },
  patch: { label: 'No promise affected', appearance: 'success' },
};
const DUE = { redesign: 'Design change due', revise: 'Promise revision due' };
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const card = xcss({ borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius', padding: 'space.150' });
const quote = xcss({ borderLeftColor: 'color.border.bold', borderLeftWidth: 'border.width.outline', borderLeftStyle: 'solid', paddingLeft: 'space.100' });

function Finding({ f, onDecide, onReopen, onAnswer, busy }) {
  const [noteFor, setNoteFor] = useState(null);
  const [note, setNote] = useState('');
  const v = VERDICT[f.verdict];
  const submit = (type) => onDecide(f.claimId, type, note).then(() => { setNoteFor(null); setNote(''); });
  return (
    <Box xcss={card}>
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={v.appearance} isBold>{v.label}</Lozenge>
          <Text weight="semibold">{f.claim ? `${f.claim.source} ${f.claim.section}` : f.claimId}</Text>
          {f.claim?.topic ? <Lozenge>{f.claim.topic}</Lozenge> : null}
          {f.byApp ? <Lozenge appearance="new">{`Written by an app or agent: ${f.byApp}`}</Lozenge> : null}
          {f.rule && !f.ruleOnly ? <Lozenge appearance="inprogress">{`Confirmed by rule: ${f.rule.join(', ')}`}</Lozenge> : null}
          {f.claim?.owner ? <User accountId={f.claim.owner} /> : null}
        </Inline>
        <Box xcss={quote}><Text>"{f.claim?.text}"</Text></Box>
        <Text><Strong>{f.elsewhere ? 'A comment or subtask says:' : 'This work item says:'}</Strong> "{f.changeQuote}"</Text>
        {f.elsewhere && f.open ? <Text size="small" color="color.text.subtle">Editing or deleting that comment or subtask does not clear this, so nobody can quietly talk a finding away. If the plan changed, say so in this work item's description, or decide below.</Text> : null}
        {(f.also || []).map((q) => <Text key={q}><Strong>A comment or subtask adds:</Strong> "{q}"</Text>)}
        <Text>{f.why}</Text>
        {f.question ? <Text><Strong>To settle it:</Strong> {f.question}</Text> : null}
        {f.needsReview ? <Text color="color.text.subtle" size="small">Benar could not find the quoted words, so a person has to confirm this one.</Text> : null}
        {f.verdict === 'unsure' && !f.needsReview ? <Text color="color.text.subtle" size="small">{f.ruleOnly && f.beforeAI ? 'Found by a rule while the AI check waits. The AI check decides whether it holds the work item.' : f.ruleOnly ? 'Found by a rule, not by the model. It does not block the work item.' : 'Benar could not find the quoted words, so it does not block on this one.'}</Text> : null}
        {f.exposure.count ? (
          <Text size="small" color="color.text.subtle">
            {plural(f.exposure.count, 'customer')} signed this{worth(f.exposure.arr)} · longest notice {f.exposure.noticeDays} days
          </Text>
        ) : null}
        {f.decision ? (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance={DUE[f.decision.type] ? 'moved' : 'success'}>{DUE[f.decision.type] || f.decision.label}</Lozenge>
            <User accountId={f.decision.by} />
            {f.decision.askedBy ? <Text size="small">approved; asked by</Text> : null}
            {f.decision.askedBy ? <User accountId={f.decision.askedBy} /> : null}
            <Text size="small">{new Date(f.decision.at).toLocaleString()}</Text>
            {f.decision.taskKey ? <Text size="small">Task <Link href={`/browse/${f.decision.taskKey}`}>{f.decision.taskKey}</Link></Text> : null}
            {f.decision.note ? <Text size="small">"{f.decision.note}"</Text> : null}
            {f.decision.type === 'not_affected' ? <Text size="small" color="color.text.subtle">{`Looked at again by ${day(new Date(new Date(f.decision.at).getTime() + 90 * 86400000).toISOString())}, or sooner if more customers sign this promise`}</Text> : null}
            {f.decision.type === 'notify' && f.decision.noticeDays ? <Text size="small">{f.decision.sentAt ? `Notice sent ${day(f.decision.sentAt)}${f.decision.proof === false ? '. No copy of the notice on its task yet: attach it there' : ''}` : 'Notice not sent yet'}</Text> : null}
            <Button appearance="subtle" spacing="compact" onClick={() => onReopen(f.claimId)} isDisabled={busy}>Reopen</Button>
          </Inline>
        ) : f.request ? (
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Lozenge appearance="moved">Waiting for the promise owner</Lozenge>
              <User accountId={f.request.by} />
              <Text size="small">{`asked: ${f.request.label}`}</Text>
              {f.request.note ? <Text size="small">"{f.request.note}"</Text> : null}
            </Inline>
            {f.canAnswer ? (
              <Inline space="space.050"><ButtonGroup>
                <Button spacing="compact" onClick={() => onAnswer(f.claimId, true)} isDisabled={busy}>Approve</Button>
                <Button spacing="compact" appearance="subtle" onClick={() => onAnswer(f.claimId, false)} isDisabled={busy}>Decline</Button>
              </ButtonGroup></Inline>
            ) : null}
            <Text size="small" color="color.text.subtle">{f.canAnswer ? 'You can answer as the promise owner or a Jira admin. The work item stays blocked until then.' : 'The owner of this promise or a Jira admin answers this. The work item stays blocked until then.'}</Text>
          </Stack>
        ) : f.open ? (
          <Stack space="space.100">
            <Inline space="space.050" rowSpace="space.050" shouldWrap>
              <Button appearance="primary" onClick={() => setNoteFor('redesign')} isDisabled={busy}>Change the design</Button>
              <Button onClick={() => submit('notify')} isDisabled={busy}>Notify customers</Button>
              <Button onClick={() => submit('revise')} isDisabled={busy}>{f.asksOwner ? 'Ask to revise the promise' : 'Revise the promise'}</Button>
              <Button appearance="subtle" onClick={() => setNoteFor('not_affected')} isDisabled={busy}>Not affected</Button>
            </Inline>
            {noteFor ? (
              <Stack space="space.100">
                <TextArea
                  placeholder={noteFor === 'not_affected' ? 'Why is this promise not affected? (required)' : 'What will change in the design?'}
                  defaultValue={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Inline space="space.100">
                  <Button appearance="primary" onClick={() => submit(noteFor)} isDisabled={busy || (noteFor === 'not_affected' && !note.trim())}>{noteFor === 'not_affected' && f.asksOwner ? 'Ask the promise owner' : 'Record decision'}</Button>
                  <Button appearance="subtle" onClick={() => setNoteFor(null)}>Cancel</Button>
                </Inline>
              </Stack>
            ) : null}
          </Stack>
        ) : null}
      </Stack>
    </Box>
  );
}

// Who can get the change when: customers not bound by the promise at once, the others as their own notice ends.
function Rollout({ r }) {
  if (!r?.steps.length) return null;
  return (
    <Box xcss={card}>
      <Stack space="space.050">
        <Text weight="semibold">Roll it out in steps</Text>
        {r.now.count ? <Text size="small">{`Now: ${plural(r.now.count, 'customer')} not bound by this promise${worth(r.now.arr, '')}`}</Text> : null}
        {r.steps.map((s) => <Text key={s.day} size="small">{`${day(s.day)}: ${s.count} more ${s.count === 1 ? 'customer' : 'customers'}${worth(s.arr, '')}`}</Text>)}
        {r.objected?.count ? <Text size="small" color="color.text.danger">{`Objected: ${r.objected.count} ${r.objected.count === 1 ? 'customer' : 'customers'}${worth(r.objected.arr, '')}. They do not get the change until someone agrees a way forward with them.`}</Text> : null}
        <Text size="small" color="color.text.subtle">Dates count from the day the notice goes out. Use them for a feature flag per customer; the work item is done when the last step is.</Text>
      </Stack>
    </Box>
  );
}

// Exact word changes that keep the promises, already checked by Benar. Nothing is written until someone applies them.
function SafeVersion({ busy, act, onApplied }) {
  const [result, setResult] = useState(null);
  const [asking, setAsking] = useState(false);
  const ask = (live) => act(async () => { setAsking(true); try { setResult(await invoke('suggest', { live })); } finally { setAsking(false); } });
  const recorded = result?.stored
    ? <Inline space="space.100" alignBlock="center"><Text size="small" color="color.text.subtle">Benar's recorded safe version for this exact sample text.</Text><Button appearance="subtle" onClick={() => ask(true)} isDisabled={busy}>Ask the model</Button></Inline>
    : null;
  const apply = () => act(async () => { await invoke('applySuggestion'); setResult(null); onApplied(); });
  if (asking) return <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Writing a safe version and checking it against every promise…</Text></Inline>;
  if (!result) return <Inline><Button onClick={() => ask(false)} isDisabled={busy}>Suggest a safe version</Button></Inline>;
  if (!result.edits.length) return <SectionMessage appearance="information" title="No safe version found"><Text>{result.givesUp ? `A version that keeps the promises would give up the goal itself: ${result.givesUp}` : 'The goal of this work item is what conflicts with the promise.'} Notify customers or revise the promise instead.</Text>{recorded}</SectionMessage>;
  return (
    <Box xcss={card}>
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center">
          <Text weight="semibold">A safe version of this work item</Text>
          <Lozenge appearance={result.goalKept === 'fully' ? 'success' : 'moved'}>{result.goalKept === 'fully' ? 'Goal kept' : 'Goal partly kept'}</Lozenge>
        </Inline>
        {result.givesUp ? <Text>{`What it gives up: ${result.givesUp}`}</Text> : null}
        {result.goalKept !== 'fully' ? <Text size="small" color="color.text.subtle">Only part of the goal survives. Read what it gives up before you apply it.</Text> : null}
        {result.edits.map((e) => (
          <Stack key={e.find} space="space.050">
            <Text><Lozenge appearance="removed">Now</Lozenge> {e.find}</Text>
            <Text><Lozenge appearance="success">Safe</Lozenge> {e.replace}</Text>
          </Stack>
        ))}
        {result.unsupported?.length
          ? <SectionMessage appearance="warning" title="States something nobody said"><Text>{`The new wording says ${result.unsupported.map((u) => `"${u}"`).join(', ')}, but neither the work item nor the promises say so. Change it to a condition before you apply it.`}</Text></SectionMessage>
          : null}
        {result.remaining.length
          ? <SectionMessage appearance="warning" title="Still conflicts">{result.remaining.map((r) => <Text key={r.source}>{`${r.source}: ${r.why}`}</Text>)}</SectionMessage>
          : <Text color="color.text.success">Benar checked this version: no promise is affected.</Text>}
        <Inline space="space.100">
          <Button appearance={result.remaining.length || result.unsupported?.length ? 'default' : 'primary'} onClick={apply} isDisabled={busy}>Apply to the work item</Button>
          <Button appearance="subtle" onClick={() => setResult(null)} isDisabled={busy}>Dismiss</Button>
        </Inline>
        {recorded}
      </Stack>
    </Box>
  );
}

function App() {
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [waitingSince, setWaitingSince] = useState(null);
  const [round, setRound] = useState(0); // a new Check again starts a new round of polling, even if the last one timed out
  const [gaveUp, setGaveUp] = useState(false);
  const [error, setError] = useState(null);

  const [gateSays, setGateSays] = useState(null);
  const [draft, setDraft] = useState(null);
  const load = () => invoke('issueView').then(setView).catch((e) => setError(e.message));
  useEffect(() => { load(); invoke('questionnaireDraft').then(setDraft).catch(() => {}); }, []);

  // A new or edited work item is checked in the background; poll until the result lands.
  // Keyed on the boolean, not the view: each poll sets a new view, which would restart the 4-minute stop forever.
  const waiting = Boolean(view?.pending || (waitingSince && view && !view.generated && !(view.checkedAt >= waitingSince)));
  useEffect(() => {
    if (!waiting) return undefined;
    setGaveUp(false);
    const t = setInterval(load, 4000);
    const stop = setTimeout(() => { clearInterval(t); setGaveUp(true); }, 4 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [waiting, round]);

  const act = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e.message.replace(/^There was an error invoking the function - /, '')); } finally { setBusy(false); }
  };
  const recheck = () => act(async () => { setWaitingSince(new Date().toISOString()); setRound((r) => r + 1); await invoke('recheck'); load(); });
  const decide = (claimId, type, note) => act(async () => setView(await invoke('decide', { claimId, type, note })));
  const reopen = (claimId) => act(async () => setView(await invoke('reopen', { claimId })));
  const answer = (claimId, approve) => act(async () => setView(await invoke('answerRequest', { claimId, approve })));
  const undo = () => act(async () => { await invoke('undoSuggestion'); applied(); });

  if (!view) return <Spinner label="Loading Benar" />;
  const checking = waiting;
  const open = (view.findings || []).filter((f) => f.open);
  const due = (view.findings || []).filter((f) => DUE[f.decision?.type]);
  const applied = () => { setWaitingSince(new Date().toISOString()); setRound((r) => r + 1); load(); jiraView.refresh().catch(() => {}); };

  return (
    <Stack space="space.200">
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      {view.talk && !checking ? <SectionMessage appearance="warning" title="A new comment or subtask is not checked yet"><Text>The workflow gate holds this work item until Benar has read it, usually within a minute. If this stays, select Check again.</Text></SectionMessage> : null}
      {checking && gaveUp ? (
        <SectionMessage appearance="information" title="Still checking"><Text>This is taking longer than usual. Reload the page to see the result, or select Check again.</Text></SectionMessage>
      ) : checking ? (
        <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Checking this work item against {view.claimCount} promises to customers…</Text></Inline>
      ) : view.unchecked ? (
        <SectionMessage appearance="information" title="Not checked yet"><Text>This work item was made before Benar or its promises, and has not been edited since. Check again checks it against {view.claimCount} promises now.</Text></SectionMessage>
      ) : view.note ? (
        <SectionMessage appearance="information"><Text>{view.note}</Text></SectionMessage>
      ) : open.length ? (
        <SectionMessage appearance="error" title={`If this ships as written, ${open.length} ${open.length === 1 ? 'promise' : 'promises'} to customers ${open.some((f) => f.verdict === 'breaks') ? (open.length === 1 ? 'becomes' : 'become') : 'may become'} untrue`}>
          <Text>{plural(view.total.count, 'customer')}{worth(view.total.arr)} · longest notice period {view.total.noticeDays} days. Decide what happens to each promise before this work item can be done.</Text>
        </SectionMessage>
      ) : due.length ? (
        <SectionMessage appearance="warning" title={due.some((f) => f.decision.type === 'redesign') ? 'Waiting for the design change' : 'Waiting for the promise to be revised'}>
          <Text>{due.some((f) => f.decision.type === 'redesign')
            ? 'This work item still describes the version that breaks the promise. Edit it, and Benar checks it again. It stays blocked until then.'
            : 'The promise still has its old wording. Save the new wording on the Benar page, and Benar checks this work item against it. It stays blocked until then.'}</Text>
        </SectionMessage>
      ) : view.shipping.waiting ? (
        <SectionMessage appearance="warning" title={`Can ship on ${day(view.shipping.shipAfter)} at the earliest, if the notice goes out today`}>
          <Text>Send the customer notice and move its task to Done. The notice period starts then, and this work item stays blocked until it ends.</Text>
        </SectionMessage>
      ) : view.shipping.shipAfter && new Date(view.shipping.shipAfter) > new Date() ? (
        <SectionMessage appearance="warning" title={`Earliest ship date: ${day(view.shipping.shipAfter)}`}><Text>Customers have been notified. This work item stays blocked until the notice period ends.</Text></SectionMessage>
      ) : view.findings.some((f) => f.decision) ? (
        <SectionMessage appearance="success" title="Every finding has a decision"><Text>This work item is clear to ship.</Text></SectionMessage>
      ) : (
        <SectionMessage appearance="success" title="No promise affected"><Text>Checked against {view.claimCount} promises.</Text></SectionMessage>
      )}
      {view.notice?.rollout ? <Objection s={{ issueKey: view.notice.parent, rollout: view.notice.rollout }} reload={load} /> : null}
      {checking ? null : <Rollout r={view.rollout} />}
      {checking ? null : (view.findings || []).map((f) => <Finding key={f.claimId} f={f} onDecide={decide} onReopen={reopen} onAnswer={answer} busy={busy} />)}
      {!checking && view.canUndo ? (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Text size="small" color="color.text.subtle">A safe version was applied to this work item.</Text>
          <Button spacing="compact" appearance="subtle" isDisabled={busy} onClick={undo}>Undo it</Button>
        </Inline>
      ) : null}
      {!checking && (open.length || due.some((f) => f.decision.type === 'redesign')) ? <SafeVersion key={view.checkedAt} busy={busy} act={act} onApplied={applied} /> : null}
      <Inline space="space.100" alignBlock="center" spread="space-between" shouldWrap>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          {view.impact && !checking ? <Lozenge appearance={IMPACT[view.impact].appearance}>{IMPACT[view.impact].label}</Lozenge> : null}
          <Text size="small" color="color.text.subtle">{view.checkedAt ? `Checked ${new Date(view.checkedAt).toLocaleString()}` : ''}</Text>
          {view.stored && !checking ? <Text size="small" color="color.text.subtle">· Benar's recorded result for this exact sample text. Check again asks the model.</Text> : null}
        </Inline>
        <Inline space="space.050">
          {view.generated ? null : <Button appearance="subtle" onClick={() => act(async () => setGateSays(await invoke('askGateHere')))} isDisabled={busy}>Ask the gate</Button>}
          {view.generated ? null : <Button appearance="subtle" onClick={recheck} isDisabled={busy}>Check again</Button>}
        </Inline>
      </Inline>
      {gateSays ? <Text size="small">{gateSays.holds ? `Moving it to Done now, Jira would say: "${gateSays.message}"` : gateSays.message ? `Warn only: the gate lets it through and records: ${gateSays.message}` : 'Moving it to Done now, the gate lets it through.'}</Text> : null}
      {draft?.total ? (
        <SectionMessage appearance={draft.sentAt ? 'success' : 'information'} title={draft.sentAt ? 'Questionnaire answers sent to the customer' : 'Questionnaire answers are internal until a person sends them'}>
          <Text>{draft.sentAt ? `Sent on ${new Date(draft.sentAt).toLocaleString()}.` : `Benar answered ${draft.answered} of ${draft.total} questions from the promises on record, in the internal comment.${draft.changing ? ` ${draft.changing} of the answers may change with open work: check the Benar page first.` : ''} Questions with no promise behind them go out as "We will come back to you".`}</Text>
          {draft.sentAt ? null : <Button appearance="primary" spacing="compact" isDisabled={busy} onClick={() => act(async () => setDraft(await invoke('sendQuestionnaire', { at: draft.at })))}>Send to customer</Button>}
        </SectionMessage>
      ) : null}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
