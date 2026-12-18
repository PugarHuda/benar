import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Strong, Text, TextArea, User, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const VERDICT = {
  breaks: { label: 'Breaks a promise', appearance: 'removed' },
  at_risk: { label: 'At risk', appearance: 'moved' },
  unsure: { label: 'Unsure', appearance: 'default' },
};
const IMPACT = {
  major: { label: 'Major: breaks a promise', appearance: 'removed' },
  minor: { label: 'Minor: may break a promise', appearance: 'moved' },
  patch: { label: 'Patch: no promise affected', appearance: 'success' },
};
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const card = xcss({ borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius', padding: 'space.150' });
const quote = xcss({ borderLeftColor: 'color.border.bold', borderLeftWidth: 'border.width.outline', borderLeftStyle: 'solid', paddingLeft: 'space.100' });

function Finding({ f, onDecide, onReopen, busy }) {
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
          {f.rule && !f.ruleOnly ? <Lozenge appearance="inprogress">{`Confirmed by rule: ${f.rule.join(', ')}`}</Lozenge> : null}
          {f.claim?.owner ? <User accountId={f.claim.owner} /> : null}
        </Inline>
        <Box xcss={quote}><Text>"{f.claim?.text}"</Text></Box>
        <Text><Strong>This work item says:</Strong> "{f.changeQuote}"</Text>
        <Text>{f.why}</Text>
        {f.question ? <Text><Strong>To settle it:</Strong> {f.question}</Text> : null}
        {f.needsReview ? <Text color="color.text.subtle" size="small">Benar could not find the quoted words, so a person has to confirm this one.</Text> : null}
        {f.verdict === 'unsure' && !f.needsReview ? <Text color="color.text.subtle" size="small">{f.ruleOnly ? 'Found by a region rule, not by the model. It does not block the work item.' : 'Benar could not find the quoted words, so it does not block on this one.'}</Text> : null}
        {f.exposure.count ? (
          <Text size="small" color="color.text.subtle">
            {f.exposure.count} customers signed this · {money(f.exposure.arr)} annual contract value · longest notice {f.exposure.noticeDays} days
          </Text>
        ) : null}
        {f.decision ? (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance="success">{f.decision.label}</Lozenge>
            <User accountId={f.decision.by} />
            <Text size="small">{new Date(f.decision.at).toLocaleString()}</Text>
            {f.decision.taskKey ? <Text size="small">Task <Link href={`/browse/${f.decision.taskKey}`}>{f.decision.taskKey}</Link></Text> : null}
            {f.decision.note ? <Text size="small">"{f.decision.note}"</Text> : null}
            {f.decision.type === 'notify' && f.decision.noticeDays ? <Text size="small">{f.decision.sentAt ? `Notice sent ${day(f.decision.sentAt)}` : 'Notice not sent yet'}</Text> : null}
            <Button appearance="subtle" spacing="compact" onClick={() => onReopen(f.claimId)} isDisabled={busy}>Reopen</Button>
          </Inline>
        ) : f.open ? (
          <Stack space="space.100">
            <Inline space="space.050" rowSpace="space.050" shouldWrap>
              <Button onClick={() => setNoteFor('redesign')} isDisabled={busy}>Change the design</Button>
              <Button onClick={() => submit('notify')} isDisabled={busy}>Notify customers</Button>
              <Button onClick={() => submit('revise')} isDisabled={busy}>Revise the promise</Button>
              <Button appearance="subtle" onClick={() => setNoteFor('not_affected')} isDisabled={busy}>Not affected</Button>
            </Inline>
            {noteFor ? (
              <Stack space="space.100">
                <TextArea
                  placeholder={noteFor === 'not_affected' ? 'Why is this promise not affected? (required)' : 'What will change in the design?'}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Inline space="space.100">
                  <Button appearance="primary" onClick={() => submit(noteFor)} isDisabled={busy || (noteFor === 'not_affected' && !note.trim())}>Record decision</Button>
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

function App() {
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [waitingSince, setWaitingSince] = useState(null);
  const [error, setError] = useState(null);

  const load = () => invoke('issueView').then(setView).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  // A new or edited work item is checked in the background; poll until the result lands.
  useEffect(() => {
    const waiting = view?.pending || (waitingSince && view?.checkedAt && view.checkedAt < waitingSince);
    if (!waiting) return undefined;
    const t = setInterval(load, 4000);
    const stop = setTimeout(() => clearInterval(t), 4 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [view, waitingSince]);

  const act = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const recheck = () => act(async () => { setWaitingSince(new Date().toISOString()); await invoke('recheck'); });
  const decide = (claimId, type, note) => act(async () => setView(await invoke('decide', { claimId, type, note })));
  const reopen = (claimId) => act(async () => setView(await invoke('reopen', { claimId })));

  if (!view) return <Spinner label="Loading Benar" />;
  const checking = view.pending || (waitingSince && view.checkedAt < waitingSince);
  const open = (view.findings || []).filter((f) => f.open);

  return (
    <Stack space="space.200">
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      {checking ? (
        <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Checking this work item against {view.claimCount} promises to customers…</Text></Inline>
      ) : view.note ? (
        <SectionMessage appearance="information"><Text>{view.note}</Text></SectionMessage>
      ) : open.length ? (
        <SectionMessage appearance="error" title={`If this ships as written, ${open.length} ${open.length === 1 ? 'promise' : 'promises'} to customers ${open.length === 1 ? 'becomes' : 'become'} untrue`}>
          <Text>{view.total.count} customers · {money(view.total.arr)} annual contract value · longest notice period {view.total.noticeDays} days. Decide what happens to each promise before this work item can be done.</Text>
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
      {checking ? null : (view.findings || []).map((f) => <Finding key={f.claimId} f={f} onDecide={decide} onReopen={reopen} busy={busy} />)}
      <Inline space="space.100" alignBlock="center" spread="space-between" shouldWrap>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          {view.impact && !checking ? <Lozenge appearance={IMPACT[view.impact].appearance}>{IMPACT[view.impact].label}</Lozenge> : null}
          <Text size="small" color="color.text.subtle">{view.checkedAt ? `Checked ${new Date(view.checkedAt).toLocaleString()}` : ''}</Text>
        </Inline>
        <Button appearance="subtle" onClick={recheck} isDisabled={busy || checking}>Check again</Button>
      </Inline>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
