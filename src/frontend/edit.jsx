// The tabs that change things: promises and customers.
import React, { useEffect, useState } from 'react';
import {
  Box, Button, ButtonGroup, CodeBlock, DatePicker, DynamicTable, FileCard, FilePicker, Heading, Inline, Label, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield, User, UserPicker, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { cell, head, money, panel, saveFile, useAct } from './common.jsx';

const STANDING = {
  holds: { label: 'Holds', appearance: 'success' },
  changing: { label: 'Changing', appearance: 'inprogress' },
  at_risk: { label: 'At risk', appearance: 'moved' },
  threatened: { label: 'Would break', appearance: 'removed' },
};

// How open work changes with the new wording: which items become safe, which start to conflict.
function Preview({ result, busy, onSave, onCancel, isNew, signers = [] }) {
  const [tasks, setTasks] = useState({});
  const makeTask = (k) => invoke('shippedTask', { id: result.id, issueKey: k }).then((t) => setTasks((x) => ({ ...x, [k]: `Task ${t} made.` })), (e) => setTasks((x) => ({ ...x, [k]: e.message })));
  const hits = (v) => v === 'breaks' || v === 'at_risk';
  const all = result.rows || [];
  const rows = all.filter((r) => !r.done);
  const already = all.filter((r) => r.done && hits(r.after?.verdict));
  const safe = rows.filter((r) => hits(r.before) && !hits(r.after?.verdict));
  const broken = rows.filter((r) => !hits(r.before) && hits(r.after?.verdict));
  const same = rows.filter((r) => hits(r.before) && hits(r.after?.verdict));
  const list = (title, appearance, items) => (items.length ? (
    <Stack space="space.050">
      <Inline><Lozenge appearance={appearance} isBold>{`${items.length} ${title}`}</Lozenge></Inline>
      {items.map((r) => <Text key={r.issueKey}><Link href={`/browse/${r.issueKey}`}>{`${r.issueKey} ${r.summary}`}</Link>{r.after?.why ? `: ${r.after.why}` : ''}</Text>)}
    </Stack>
  ) : null);
  return (
    <Stack space="space.150">
      <Heading size="small">{isNew ? 'If you made this promise today' : 'With the new wording'}</Heading>
      {result.stopped ? <SectionMessage appearance="warning"><Text>{`Not every work item was tried: ${result.stopped}`}</Text></SectionMessage> : null}
      {(result.examples || []).map((x) => (
        <Text key={x.text}><Lozenge appearance={x.ok ? 'success' : 'removed'}>{x.ok ? 'As expected' : 'Not as expected'}</Lozenge>{` ${x.expect === 'hold' ? 'Must be held' : 'Must pass'}: "${x.text}"`}</Text>
      ))}
      {signers.length ? (
        <SectionMessage appearance="information" title={`${signers.length} ${signers.length === 1 ? 'customer' : 'customers'} signed the current wording`}>
          <Text>{`${signers.map((c) => c.name).join(', ')} · ${money(signers.reduce((n, c) => n + (c.arr || 0), 0))}. A new wording may need their agreement before it applies to them.`}</Text>
        </SectionMessage>
      ) : null}
      {list('become safe', 'success', safe)}
      {list('start to conflict', 'removed', broken)}
      {list('still conflict', 'moved', same)}
      {already.length ? (
        <SectionMessage appearance="warning" title={`${already.length} finished in the last 30 days ${already.length === 1 ? 'conflicts' : 'conflict'} with it`}>
          <Text>This promise may be untrue already. Look at these before you sign or save it.</Text>
        </SectionMessage>
      ) : null}
      {list('finished, conflict already', 'removed', already)}
      {result.shipped?.length ? (
        <SectionMessage appearance="warning" title={`${result.shipped.length} finished in the last 90 days ${result.shipped.length === 1 ? 'names' : 'name'} something it does not allow`}>
          <Text>{`Found by the promise's limits alone (regions, vendors, TLS), without the AI check.${result.shippedSigners?.count ? ` If this work shipped, the promise may already be untrue for ${result.shippedSigners.count} ${result.shippedSigners.count === 1 ? 'customer' : 'customers'} who signed it (${money(result.shippedSigners.arr)} a year).` : ''}`}</Text>
          {result.shipped.map((r) => (
            <Stack key={r.issueKey} space="space.050">
              <Text><Link href={`/browse/${r.issueKey}`}>{`${r.issueKey} ${r.summary}`}</Link>{`: ${r.why}`}</Text>
              <Inline>{tasks[r.issueKey] ? <Text size="small">{tasks[r.issueKey]}</Text> : <Button spacing="compact" onClick={() => makeTask(r.issueKey)}>Make a task to look into it</Button>}</Inline>
            </Stack>
          ))}
        </SectionMessage>
      ) : null}
      <Text color="color.text.subtle">{`Tried on ${rows.length} open work items${all.length > rows.length ? ` and ${all.length - rows.length} finished in the last 30 days` : ''}. ${rows.length - safe.length - broken.length - same.length} open ones are not affected either way.`}</Text>
      <Inline><ButtonGroup>
        <Button appearance="primary" isDisabled={busy} onClick={onSave}>{isNew ? 'Add this promise' : 'Save this wording'}</Button>
        <Button appearance="subtle" onClick={onCancel}>{isNew ? 'Do not add it' : 'Keep the old wording'}</Button>
      </ButtonGroup></Inline>
    </Stack>
  );
}

// Polls a preview that runs in the background.
function usePreview() {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (preview?.status !== 'running') return undefined;
    const t = setInterval(() => invoke('previewResult', { id: preview.id }).then((r) => { if (r?.status === 'done') setPreview(r); }).catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [preview]);
  const start = async (claim) => { const { id } = await invoke('previewClaim', { claim }); setPreview({ id, status: 'running' }); };
  return { preview, start, clear: () => setPreview(null) };
}

// Fields keep their own text (defaultValue). Sending every keystroke back as `value` is a round trip on Forge, and
// fast typing loses letters to it. To empty a field, give it a new key.
const commas = (t) => t.split(',').map((r) => r.trim()).filter(Boolean);
const lines = (t) => t.split('\n').map((r) => r.trim()).filter(Boolean);

function EditPromise({ claim, close, reload, customers = [] }) {
  const [draft, setDraft] = useState({
    ...claim, regions: (claim.regions || []).join(', '), vendors: (claim.vendors || []).join(', '), maxDays: String(claim.maxDays || ''), reviewDays: String(claim.reviewDays || ''), minTls: claim.minTls || '', until: claim.until || '',
    hold: (claim.examples?.hold || []).join('\n'), pass: (claim.examples?.pass || []).join('\n'),
  });
  const { preview, start } = usePreview();
  const { busy, act, errorBox } = useAct();
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const payload = () => ({ id: claim.id, text: draft.text, source: draft.source, section: draft.section, topic: draft.topic, owner: draft.owner, controls: draft.controls || '', enforce: draft.enforce || null,
    regions: commas(draft.regions), vendors: commas(draft.vendors), maxDays: draft.maxDays.trim() || 0, reviewDays: draft.reviewDays.trim() || 0, minTls: draft.minTls.trim(), until: draft.until, examples: { hold: lines(draft.hold), pass: lines(draft.pass) },
  });
  const reworded = draft.text.trim() !== claim.text;

  const startPreview = () => act(() => start(payload()));
  const saveDetails = () => act(async () => { await invoke('saveDetails', { claim: payload() }); await reload(); close(); });
  const saveWording = () => act(async () => { await invoke('applyPreview', { id: preview.id }); await reload(); close(); });

  return (
    <Box xcss={panel}>
      <Stack space="space.150">
        <Heading size="small">{`Edit ${claim.source} ${claim.section || ''}`}</Heading>
        {errorBox}
        <Label labelFor="edit-text">Wording</Label>
        <TextArea id="edit-text" defaultValue={draft.text} isDisabled={Boolean(preview)} onChange={set('text')} />
        <Inline space="space.100">
          <Stack><Label labelFor="edit-section">Section</Label><Textfield id="edit-section" defaultValue={draft.section} onChange={set('section')} /></Stack>
          <Stack><Label labelFor="edit-topic">Topic</Label><Textfield id="edit-topic" defaultValue={draft.topic} onChange={set('topic')} /></Stack>
          <Stack><Label labelFor="edit-review">Confirm it is still true every (days)</Label><Textfield id="edit-review" placeholder="90" defaultValue={draft.reviewDays} onChange={set('reviewDays')} /></Stack>
          <Stack><Label labelFor="edit-controls">Controls it evidences (optional)</Label><Textfield id="edit-controls" placeholder="SOC 2 CC6.1; ISO 27001 A.5.34" defaultValue={draft.controls || ''} onChange={set('controls')} /></Stack>
        </Inline>
        <Heading size="xsmall">Limits that code checks by itself (optional)</Heading>
        <Inline space="space.100" shouldWrap>
          <Stack><Label labelFor="edit-regions">Allowed cloud regions</Label><Textfield id="edit-regions" placeholder="eu-central-1, eu-west-1" defaultValue={draft.regions} onChange={set('regions')} /></Stack>
          <Stack><Label labelFor="edit-vendors">Approved vendors</Label><Textfield id="edit-vendors" placeholder="AWS, Mailgun" defaultValue={draft.vendors} onChange={set('vendors')} /></Stack>
          <Stack><Label labelFor="edit-days">Longest allowed, in days</Label><Textfield id="edit-days" placeholder="90" defaultValue={draft.maxDays} onChange={set('maxDays')} /></Stack>
          <Stack><Label labelFor="edit-tls">Lowest TLS version</Label><Textfield id="edit-tls" placeholder="1.2" defaultValue={draft.minTls} onChange={set('minTls')} /></Stack>
          <Stack><Label labelFor="edit-until">Ends on (when the contract does)</Label><DatePicker id="edit-until" placeholder="No end date" defaultValue={draft.until} onChange={(v) => setDraft((d) => ({ ...d, until: v || '' }))} /></Stack>
        </Inline>
        <Heading size="xsmall">Examples, tried again whenever you preview (optional)</Heading>
        <Label labelFor="edit-hold">Work that must be held, one per line</Label>
        <TextArea id="edit-hold" defaultValue={draft.hold} isDisabled={Boolean(preview)} onChange={set('hold')} />
        <Label labelFor="edit-pass">Work that must pass, one per line</Label>
        <TextArea id="edit-pass" defaultValue={draft.pass} isDisabled={Boolean(preview)} onChange={set('pass')} />
        <UserPicker
          name="owner"
          label="Owner"
          defaultValue={claim.owner || undefined}
          description="The owner follows every work item that threatens this promise. Anyone can ask to mark it as not affected or to revise it; the owner or a Jira admin approves."
          onChange={(u) => setDraft((d) => ({ ...d, owner: u?.id || '' }))}
        />
        <Stack>
          <Label labelFor="edit-enforce">When work would break it</Label>
          <Select
            inputId="edit-enforce"
            defaultValue={draft.enforce === 'warn' ? { label: 'Warn only: let the work through and record it', value: 'warn' } : { label: 'Hold the work (the gate refuses it)', value: '' }}
            options={[{ label: 'Hold the work (the gate refuses it)', value: '' }, { label: 'Warn only: let the work through and record it', value: 'warn' }]}
            onChange={(o) => setDraft((d) => ({ ...d, enforce: o?.value || '' }))}
          />
          <Text size="small" color="color.text.subtle">Warn only suits a new promise: findings still appear and need a decision, but the workflow gate lets the work through and the audit trail records it. Switch to hold once its findings look right.</Text>
        </Stack>
        {preview?.status === 'done' ? <Preview result={preview} busy={busy} onCancel={close} onSave={saveWording} signers={reworded ? customers.filter((c) => (c.documents || []).includes(claim.source) && !c.terms?.[claim.id]?.exempt) : []} /> : null}
        {preview?.status === 'running' ? <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Trying the new wording on all open work…</Text></Inline> : null}
        {!preview ? (
          <Inline><ButtonGroup>
            {reworded
              ? <Button appearance="primary" isDisabled={busy || !draft.text.trim()} onClick={startPreview}>Preview on open work</Button>
              : <Button appearance="primary" isDisabled={busy} onClick={saveDetails}>Save</Button>}
            {reworded ? null : <Button isDisabled={busy} onClick={startPreview}>Try on open work</Button>}
            <Button appearance="subtle" onClick={close}>Cancel</Button>
          </ButtonGroup></Inline>
        ) : null}
      </Stack>
    </Box>
  );
}

// A contract longer than Benar reads at once: say how much was left, so nobody takes the list for the whole document.
const unreadNote = ({ unread, unreadPages }) => `Benar did not read all of this document: ${[unreadPages ? `${unreadPages} pages after page 150` : '', unread ? `the last ${unread}% of its text${unreadPages ? ' from the first 150 pages' : ''}` : ''].filter(Boolean).join(' and ')}. Paste the rest under "Find promises in a document" to read it too.`;

function AddPromises({ reload }) {
  const [draft, setDraft] = useState({ text: '', source: '', section: '' });
  const [round, setRound] = useState(0);
  const [paste, setPaste] = useState({ text: '', source: '' });
  const [url, setUrl] = useState('');
  const [found, setFound] = useState(null);
  const { preview, start, clear } = usePreview();
  const { busy, act, errorBox } = useAct();
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const reset = () => { setDraft({ text: '', source: '', section: '' }); setRound((n) => n + 1); };
  const keep = (c) => act(async () => { await invoke('addClaim', { claim: c }); setFound({ ...found, candidates: found.candidates.filter((x) => x !== c) }); await reload(); });
  return (
    <Stack space="space.300">
      {errorBox}
      {found ? (
        <Box xcss={panel}>
          <Stack space="space.100">
            <Heading size="small">{found.candidates.length ? `Found ${found.candidates.length} ${found.candidates.length === 1 ? "promise" : "promises"}. Keep the ones that count.` : 'No new promises to add from that text.'}</Heading>
            {found.unread || found.unreadPages ? <SectionMessage appearance="warning"><Text>{unreadNote(found)}</Text></SectionMessage> : null}
            {found.compared ? <SectionMessage appearance="information"><Text>{found.compared}</Text></SectionMessage> : null}
            {found.candidates.map((c) => (
              <Inline key={c.text} space="space.100" alignBlock="center" spread="space-between">
                <Text>{`${c.section ? `${c.section} · ` : ''}${c.text}`}</Text>
                <Button spacing="compact" isDisabled={busy} onClick={() => keep(c)}>Keep</Button>
              </Inline>
            ))}
          </Stack>
        </Box>
      ) : null}
      <Stack space="space.100">
        <Heading size="small">Add a promise</Heading>
        <Text size="small" color="color.text.subtle">A new promise is checked against all open work right away. Being asked to sign something new? Try it first, and see which open work would break it.</Text>
        <TextArea aria-label="Promise wording" placeholder="The exact wording, e.g. Customer data is stored only in the EU." key={`t${round}`} defaultValue={draft.text} onChange={set('text')} />
        <Inline space="space.100">
          <Textfield aria-label="Document" placeholder="Document, e.g. DPA v3" key={`d${round}`} defaultValue={draft.source} onChange={set('source')} />
          <Textfield aria-label="Section" placeholder="Section, e.g. §4.2" key={`s${round}`} defaultValue={draft.section} onChange={set('section')} />
          <Button appearance="primary" isDisabled={busy || !draft.text || !draft.source} onClick={() => act(async () => { await invoke('addClaim', { claim: draft }); reset(); await reload(); })}>Add</Button>
          <Button isDisabled={busy || !draft.text || !draft.source || preview?.status === 'running'} onClick={() => act(() => start(draft))}>Try it first</Button>
        </Inline>
        {preview?.status === 'running' ? <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Trying this promise on all open work…</Text></Inline> : null}
        {preview?.status === 'done' ? (
          <Box xcss={panel}><Preview isNew result={preview} busy={busy} onCancel={clear} onSave={() => act(async () => { await invoke('applyPreview', { id: preview.id }); clear(); reset(); await reload(); })} /></Box>
        ) : null}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Import from a Confluence page</Heading>
        <Text size="small" color="color.text.subtle">Benar copies the promises it finds word for word, and flags them if the wording later disappears from the page. Benar has to be connected to Confluence on this site.</Text>
        <Inline space="space.100">
          <Textfield aria-label="Confluence page link" placeholder="https://…/wiki/spaces/…/pages/123456/…" defaultValue={url} onChange={(e) => setUrl(e.target.value)} />
          <Button isDisabled={busy || !url} onClick={() => act(async () => setFound(await invoke('extractFromPage', { url })))}>{busy ? 'Reading…' : 'Find promises'}</Button>
        </Inline>
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Find promises in a document</Heading>
        <Textfield aria-label="Document name" placeholder="Document name, e.g. Security Addendum v2" defaultValue={paste.source} onChange={(e) => setPaste((p) => ({ ...p, source: e.target.value }))} />
        <TextArea aria-label="Document text" placeholder="Paste a DPA, security addendum or trust page" defaultValue={paste.text} onChange={(e) => setPaste((p) => ({ ...p, text: e.target.value }))} />
        <Inline><Button isDisabled={busy || !paste.text || !paste.source} onClick={() => act(async () => setFound(await invoke('extractClaims', paste)))}>{busy ? 'Reading…' : 'Find promises'}</Button></Inline>
        <FilePicker label="Or a PDF of the contract" onChange={(files) => { const f = files[0]; if (f) act(async () => setFound(await invoke('extractFromPdf', { data: f.data, source: paste.source || String(f.name || '').replace(/\.pdf$/i, '') }))); }} />
        <Text size="small" color="color.text.subtle">The document name above is used for the PDF too; without one, the file name. The text is read inside Forge.</Text>
      </Stack>
    </Stack>
  );
}

// The limits of every promise as an OPA / Conftest policy, for pull requests that change infrastructure.
// A file to download, and Show to read it on the page when a browser refuses the download.
function Export({ title, help, fileName, text, csv = false }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <Stack space="space.100">
      {title ? <Heading size="small">{title}</Heading> : null}
      <Text size="small" color="color.text.subtle">{help}</Text>
      <Inline space="space.100">
        <FileCard fileName={fileName} fileType={csv ? 'text/csv' : 'text/plain'} onDownload={() => saveFile(fileName, new Blob([csv ? `\uFEFF${text}` : text], { type: csv ? 'text/csv' : 'text/plain' }))} />
        <Button appearance="subtle" spacing="compact" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</Button>
      </Inline>
      {open ? <CodeBlock language="text" text={text} /> : null}
    </Stack>
  );
}

// Which promises the rules and the pull request policy can check without AI, so owners know where a limit would help.
const coverage = (claims) => {
  const n = claims.filter((c) => c.regions?.length || c.vendors?.length || c.minTls).length;
  return `${n} of ${claims.length} promises have limits (regions, vendors or a TLS version) that the rules and the pull request policy check without AI. ${n === claims.length ? 'Every promise has one.' : `The other ${claims.length - n} rely on the model alone; Edit adds limits where the wording has them.`}`;
};

export function Promises({ data, reload }) {
  const [editing, setEditing] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const [done, setDone] = useState(null);
  const { busy, act, errorBox } = useAct();
  const limited = (c) => Boolean(c.regions?.length || c.vendors?.length || c.minTls);
  const doneButton = (c) => limited(c) ? <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => setDone(await invoke('checkDoneWork', { id: c.id })))}>Check finished work</Button> : null;
  const claim = data.claims.find((c) => c.id === editing);
  const actions = (c) => (
    <ButtonGroup>
      <Button spacing="compact" isDisabled={busy} onClick={() => setEditing(c.id)}>Edit</Button>
      <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => setEvidence({ c, csv: await invoke('auditCsv', { claimId: c.id }) }))}>Evidence</Button>
      {doneButton(c)}
      <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('confirmClaim', { id: c.id }); await reload(); })}>Still true</Button>
      <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('deleteClaim', { id: c.id }); await reload(); })}>Remove</Button>
    </ButtonGroup>
  );
  return (
    <Stack space="space.300">
      {errorBox}
      {claim ? <EditPromise key={claim.id} claim={claim} close={() => setEditing(null)} reload={reload} customers={data.customers} /> : null}
      {evidence ? (
        <Export csv fileName={`benar-evidence-${evidence.c.id}-${new Date().toISOString().slice(0, 10)}.csv`} text={evidence.csv}
          help={`Evidence for ${evidence.c.source} ${evidence.c.section || ''}: every audit entry about this promise or about work that touched it, ending with the latest seal.`} />
      ) : null}
      {done ? (
        <SectionMessage appearance={done.found?.length ? 'warning' : done.error ? 'error' : 'success'} title={done.error || (done.found.length ? `${done.found.length} finished ${done.found.length === 1 ? 'work item names' : 'work items name'} something ${done.source} does not allow` : `No finished work names something ${done.source} does not allow`)}>
          {done.error ? null : <Text>{`${done.searched || ''} Found by the promise's limits alone, without the AI check, so look at each before saying the promise was broken.`}</Text>}
          {(done.found || []).map((r) => <Text key={r.work_item}><Link href={`/browse/${r.work_item}`}>{`${r.work_item} ${r.summary}`}</Link>{`: ${r.why}`}</Text>)}
          <Inline><Button spacing="compact" appearance="subtle" onClick={() => setDone(null)}>Close</Button></Inline>
        </SectionMessage>
      ) : null}
      {data.claims.length ? <Text>{coverage(data.claims)}</Text> : null}
      <DynamicTable
        rowsPerPage={20}
        head={head('Promise', 'Source', 'Standing', 'Customers', 'Work held', 'Owner', '')}
        rows={data.claims.map((c) => ({
          key: c.id,
          cells: [
            cell('t', <Text>{c.text}</Text>),
            cell('s', c.controls ? <Stack space="space.050"><Text>{`${c.source} ${c.section || ''}`}</Text><Text size="small" color="color.text.subtle">{c.controls}</Text></Stack> : `${c.source} ${c.section || ''}`),
            cell('g', (
              <Stack space="space.050">
                <Lozenge appearance={STANDING[c.standing].appearance}>{STANDING[c.standing].label}</Lozenge>
                {c.status === 'revising' ? <Lozenge appearance="moved">Being revised</Lozenge> : null}
                {c.enforce === 'warn' ? <Lozenge appearance="new">Gate: warn only</Lozenge> : null}
                {c.drifted ? <Lozenge appearance="moved">No longer on its page</Lozenge> : null}
                {c.waived ? <Lozenge appearance="moved">{`Waived on ${c.waived.waived} of the last ${c.waived.of}`}</Lozenge> : null}
                {c.waived ? <Text size="small" color="color.text.subtle">{`Work keeps being marked not affected${c.cost.days ? `, and it held ${c.cost.days} ${c.cost.days === 1 ? 'day' : 'days'} of work` : ''}. Revise the promise if practice has changed, or keep holding work to it.`}</Text> : null}
                {c.reviseTask && c.waived ? <Text size="small">Task <Link href={`/browse/${c.reviseTask}`}>{c.reviseTask}</Link></Text>
                  : c.waived && data.isAdmin ? <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('reviseTask', { claimId: c.id }); await reload(); })}>Make a task to revise it</Button> : null}
                {c.costLine ? <Text size="small">{c.costLine}</Text> : null}
                {c.record?.touched ? <Text size="small" color="color.text.subtle">{`${c.record.touched} work ${c.record.touched === 1 ? 'item' : 'items'} touched it: ${c.record.waived} not affected, ${c.record.redesigned} redesigned, ${c.record.notified} notified, ${c.record.revised} revised`}</Text> : null}
                {c.until ? <Text size="small" color="color.text.subtle">{`Ends ${c.until}`}</Text> : null}
                {c.confirmedAt || c.reviewDays ? <Text size="small" color="color.text.subtle">{[c.confirmedAt && `Confirmed still true ${new Date(c.confirmedAt).toLocaleDateString()}`, c.reviewDays && `every ${c.reviewDays} days`].filter(Boolean).join(', ')}</Text> : null}
                {c.touched && Date.now() - new Date(c.touched).getTime() < 90 * 86400000
                  ? <Text size="small" color="color.text.subtle">{`Last touched by work ${new Date(c.touched).toLocaleDateString()}`}</Text>
                  : <Lozenge appearance="default">{c.touched ? 'Untested 90+ days' : 'Untested by work'}</Lozenge>}
              </Stack>
            )),
            cell('k', String(c.signed)),
            cell('w', c.cost.items ? `${c.cost.items} ${c.cost.items === 1 ? 'item' : 'items'}, ${c.cost.days} ${c.cost.days === 1 ? 'day' : 'days'}` : ''),
            cell('o', c.owner ? <User accountId={c.owner} /> : ''),
            cell('x', data.isAdmin ? actions(c) : (
              <ButtonGroup>
                {c.owner && c.owner === data.me ? <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('confirmClaim', { id: c.id }); await reload(); })}>Still true</Button> : null}
                {doneButton(c)}
              </ButtonGroup>
            )),
          ],
        }))}
      />
      <Export title="Tell coding agents before they plan" fileName="AGENTS.md" text={data.agents}
        help="Every promise and its limits as an AGENTS.md (or a skill) for Claude Code, Cursor, Codex or Rovo Dev. Put it in the repository: the agent knows the promises before it writes a plan, and checks the plan through Benar's MCP tool instead of finding out when the work item is held." />
      <Export title="Hold pull requests to the same promises" fileName="benar.rego" text={data.policy}
        help="The allowed regions, approved vendors and lowest TLS version of your promises as a policy for OPA or Conftest. Add it to the repository that holds your Terraform or Kubernetes files and run it in CI: a plan that names a region, vendor or TLS version a promise does not allow fails, with the promise in the message. Cloud policy names such as ELBSecurityPolicy-TLS-1-0-2015-04 count. Nothing leaves Atlassian; your CI runs it." />
      {data.isAdmin ? <AddPromises reload={reload} /> : <Text size="small" color="color.text.subtle">Only Jira admins can add or change promises.</Text>}
      {data.ended?.length ? (
        <Stack space="space.100">
          <Heading size="small">Ended promises</Heading>
          <Text size="small" color="color.text.subtle">Kept for the record. They no longer hold work.</Text>
          {data.ended.map((c) => <Text key={c.id}>{`${c.source}, ended ${c.until}: ${c.text}`}</Text>)}
        </Stack>
      ) : null}
    </Stack>
  );
}

const CSV_HELP = 'Columns: name, annual value, notice days, documents (separate with ;), and optionally terms, e.g. C02=60; C13=exempt, and a renewal date such as 2027-03-31 (31 Mar 2027 and 03/31/2027 work too). A Salesforce or HubSpot export works as it comes, once it has a column with the signed documents. One row per customer. A customer with the same name is updated; columns the file does not have keep what was on record.';
const fromBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(String(b64).split(',').pop()), (c) => c.charCodeAt(0)));
const terms = (t, claims) => Object.entries(t || {}).map(([id, v]) => {
  const c = claims.find((x) => x.id === id);
  return `${c ? `${c.source} ${c.section || ''}`.trim() : id}: ${v.exempt ? 'exempt' : `${v.noticeDays} days`}`;
}).join(', ');

// Terms one customer negotiated for one promise.
function OwnTerms({ data, reload }) {
  const [term, setTerm] = useState({ noticeDays: '' });
  const [round, setRound] = useState(0);
  const { busy, act, errorBox } = useAct();
  const save = (exempt) => act(async () => { await invoke('setTerm', { customerId: term.customer.value, claimId: term.claim.value, noticeDays: term.noticeDays, exempt }); setTerm((t) => ({ ...t, noticeDays: '' })); setRound((n) => n + 1); await reload(); });
  const ready = !busy && term.customer && term.claim;
  const wide = xcss({ width: '260px' });
  return (
    <Stack space="space.100">
      <Heading size="small">Set a customer's own terms</Heading>
      <Text size="small" color="color.text.subtle">For a customer who negotiated a different notice period for one promise, or never agreed to it. Save with no days to go back to the standard terms.</Text>
      {errorBox}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Box xcss={wide}><Select inputId="term-customer" placeholder="Customer" options={data.customers.map((c) => ({ label: c.name, value: c.id }))} onChange={(customer) => setTerm((t) => ({ ...t, customer }))} /></Box>
        <Box xcss={wide}><Select inputId="term-claim" placeholder="Promise" options={data.claims.map((c) => ({ label: `${c.source} ${c.section || ''} ${c.topic || ''}`, value: c.id }))} onChange={(claim) => setTerm((t) => ({ ...t, claim }))} /></Box>
        <Textfield aria-label="Notice in days" placeholder="Notice in days" key={round} defaultValue={term.noticeDays} onChange={(e) => setTerm((t) => ({ ...t, noticeDays: e.target.value }))} />
        <Button isDisabled={!ready} onClick={() => save(false)}>Save notice</Button>
        <Button appearance="subtle" isDisabled={!ready} onClick={() => save(true)}>Exempt</Button>
      </Inline>
    </Stack>
  );
}

// ponytail: the first five as links; a JQL search (benarOpen > 0) shows them all
const keys = (list = []) => (list.length ? <Inline space="space.050" shouldWrap>{list.slice(0, 5).map((k) => <Link key={k} href={`/browse/${k}`}>{k}</Link>)}{list.length > 5 ? <Text size="small" color="color.text.subtle">{`+${list.length - 5} more`}</Text> : null}</Inline> : '');

export function Customers({ data, reload }) {
  const [csv, setCsv] = useState('');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const [brief, setBrief] = useState(null);
  const { busy, act, errorBox } = useAct();
  if (!data.isAdmin) return <Text>Only Jira admins can see which customers signed what.</Text>;
  const run = (text) => act(async () => { const r = await invoke('importCustomers', { csv: text }); setResult(r); if (r.saved) { setCsv(''); setRound((n) => n + 1); await reload(); } });
  const remove = (c) => <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('deleteCustomer', { id: c.id }); await reload(); })}>Remove</Button>;
  const forRenewal = (c) => <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => setBrief({ c, ...(await invoke('customerCsv', { customerId: c.id })) }))}>For renewal</Button>;
  return (
    <Stack space="space.300">
      {errorBox}
      {brief ? (
        <Stack space="space.050">
          <Text>{brief.summary}</Text>
          <Export csv fileName={`benar-${brief.c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`} text={brief.csv}
            help={`The file, for a renewal call with ${brief.c.name}: each promise they signed, how it stands, the open work that would break it, the changes they are being told about, and what was decided so far.`} />
          <Export title={`For ${brief.c.name} themselves`} fileName={`promises-${brief.c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.txt`} text={brief.statement}
            help="Each promise they signed and whether a change is coming, without work items or contract value. A draft: read it before you send it." />
        </Stack>
      ) : null}
      <DynamicTable
        rowsPerPage={20}
        head={head('Customer', 'Annual value', 'Signed', 'Notice', 'Renews', 'Own terms', 'Open work at risk', 'Changes coming', '')}
        rows={data.customers.map((c) => ({
          key: c.id,
          cells: [cell('n', c.name), cell('a', money(c.arr)), cell('d', (c.documents || []).join(', ')), cell('p', `${c.noticeDays} days`), cell('w', c.renewsOn || ''), cell('t', terms(c.terms, data.claims)), cell('r', keys(c.atRisk)), cell('c', keys(c.changing)), cell('x', <Inline space="space.050">{forRenewal(c)}{remove(c)}</Inline>)],
        }))}
      />
      {data.customers.length && data.claims.length ? <OwnTerms data={data} reload={reload} /> : null}
      <Stack space="space.100">
        <Heading size="small">Import customers from CSV</Heading>
        <Text size="small" color="color.text.subtle">{CSV_HELP}</Text>
        <FilePicker label="CSV file" onChange={(files) => { if (files[0]) run(fromBase64(files[0].data)); }} />
        <TextArea aria-label="CSV text" placeholder={'Name,Annual value,Notice days,Documents,Terms,Renewal date\nAcme,120000,30,DPA v3; Trust Center,C02=60,2027-03-31'} key={round} defaultValue={csv} onChange={(e) => setCsv(e.target.value)} />
        <Inline><Button isDisabled={busy || !csv.trim()} onClick={() => run(csv)}>Import</Button></Inline>
        {result?.errors.length ? <SectionMessage appearance="error" title="Nothing was imported"><Text>{result.errors.join(' ')}</Text></SectionMessage> : null}
        {result?.saved ? <SectionMessage appearance={result.unknown.length ? 'warning' : 'success'} title={`${result.saved} ${result.saved === 1 ? "customer" : "customers"} imported`}><Text>{result.unknown.length ? `No promise comes from: ${result.unknown.join(', ')}. Check the spelling of those document names.` : 'All their documents match promises on record.'}</Text></SectionMessage> : null}
      </Stack>
    </Stack>
  );
}
