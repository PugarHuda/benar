// The tabs that change things: promises and customers.
import React, { useEffect, useState } from 'react';
import {
  Box, Button, ButtonGroup, DynamicTable, FilePicker, Heading, Inline, Label, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield, User, UserPicker,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { cell, head, money, panel, useAct } from './common.jsx';

const STANDING = {
  holds: { label: 'Holds', appearance: 'success' },
  changing: { label: 'Changing', appearance: 'inprogress' },
  at_risk: { label: 'At risk', appearance: 'moved' },
  threatened: { label: 'Would break', appearance: 'removed' },
};

// How open work changes with the new wording: which items become safe, which start to conflict.
function Preview({ result, busy, onSave, onCancel, isNew }) {
  const hits = (v) => v === 'breaks' || v === 'at_risk';
  const rows = result.rows || [];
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
      {list('become safe', 'success', safe)}
      {list('start to conflict', 'removed', broken)}
      {list('still conflict', 'moved', same)}
      <Text color="color.text.subtle">{`Tried on ${rows.length} open work items. ${rows.length - safe.length - broken.length - same.length} are not affected either way.`}</Text>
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

const commas = (t) => t.split(',').map((r) => r.trim()).filter(Boolean);
const lines = (t) => t.split('\n').map((r) => r.trim()).filter(Boolean);

function EditPromise({ claim, close, reload }) {
  const [draft, setDraft] = useState({
    ...claim, regions: (claim.regions || []).join(', '), vendors: (claim.vendors || []).join(', '), maxDays: String(claim.maxDays || ''), minTls: claim.minTls || '',
    hold: (claim.examples?.hold || []).join('\n'), pass: (claim.examples?.pass || []).join('\n'),
  });
  const { preview, start } = usePreview();
  const { busy, act, errorBox } = useAct();
  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });
  const payload = () => ({ id: claim.id, text: draft.text, source: draft.source, section: draft.section, topic: draft.topic, owner: draft.owner,
    regions: commas(draft.regions), vendors: commas(draft.vendors), maxDays: draft.maxDays.trim() || 0, minTls: draft.minTls.trim(), examples: { hold: lines(draft.hold), pass: lines(draft.pass) },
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
        <TextArea id="edit-text" value={draft.text} isDisabled={Boolean(preview)} onChange={set('text')} />
        <Inline space="space.100">
          <Stack><Label labelFor="edit-section">Section</Label><Textfield id="edit-section" value={draft.section} onChange={set('section')} /></Stack>
          <Stack><Label labelFor="edit-topic">Topic</Label><Textfield id="edit-topic" value={draft.topic} onChange={set('topic')} /></Stack>
        </Inline>
        <Heading size="xsmall">Limits that code checks by itself (optional)</Heading>
        <Inline space="space.100" shouldWrap>
          <Stack><Label labelFor="edit-regions">Allowed cloud regions</Label><Textfield id="edit-regions" placeholder="eu-central-1, eu-west-1" value={draft.regions} onChange={set('regions')} /></Stack>
          <Stack><Label labelFor="edit-vendors">Approved vendors</Label><Textfield id="edit-vendors" placeholder="AWS, Mailgun" value={draft.vendors} onChange={set('vendors')} /></Stack>
          <Stack><Label labelFor="edit-days">Longest allowed, in days</Label><Textfield id="edit-days" placeholder="90" value={draft.maxDays} onChange={set('maxDays')} /></Stack>
          <Stack><Label labelFor="edit-tls">Lowest TLS version</Label><Textfield id="edit-tls" placeholder="1.2" value={draft.minTls} onChange={set('minTls')} /></Stack>
        </Inline>
        <Heading size="xsmall">Examples, tried again whenever you preview (optional)</Heading>
        <Label labelFor="edit-hold">Work that must be held, one per line</Label>
        <TextArea id="edit-hold" value={draft.hold} isDisabled={Boolean(preview)} onChange={set('hold')} />
        <Label labelFor="edit-pass">Work that must pass, one per line</Label>
        <TextArea id="edit-pass" value={draft.pass} isDisabled={Boolean(preview)} onChange={set('pass')} />
        <UserPicker
          name="owner"
          label="Owner"
          defaultValue={claim.owner || undefined}
          description="The owner follows every work item that threatens this promise. Only the owner or a Jira admin can mark it as not affected or have it revised."
          onChange={(u) => setDraft({ ...draft, owner: u?.id || '' })}
        />
        {preview?.status === 'done' ? <Preview result={preview} busy={busy} onCancel={close} onSave={saveWording} /> : null}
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

function AddPromises({ reload }) {
  const [draft, setDraft] = useState({ text: '', source: '', section: '' });
  const [paste, setPaste] = useState({ text: '', source: '' });
  const [url, setUrl] = useState('');
  const [found, setFound] = useState(null);
  const { preview, start, clear } = usePreview();
  const { busy, act, errorBox } = useAct();
  const keep = (c) => act(async () => { await invoke('addClaim', { claim: c }); setFound(found.filter((x) => x !== c)); await reload(); });
  return (
    <Stack space="space.300">
      {errorBox}
      {found ? (
        <Box xcss={panel}>
          <Stack space="space.100">
            <Heading size="small">{found.length ? `Found ${found.length} ${found.length === 1 ? "promise" : "promises"}. Keep the ones that count.` : 'No new promises to add from that text.'}</Heading>
            {found.map((c) => (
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
        <TextArea aria-label="Promise wording" placeholder="The exact wording, e.g. Customer data is stored only in the EU." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <Inline space="space.100">
          <Textfield aria-label="Document" placeholder="Document, e.g. DPA v3" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} />
          <Textfield aria-label="Section" placeholder="Section, e.g. §4.2" value={draft.section} onChange={(e) => setDraft({ ...draft, section: e.target.value })} />
          <Button appearance="primary" isDisabled={busy || !draft.text || !draft.source} onClick={() => act(async () => { await invoke('addClaim', { claim: draft }); setDraft({ text: '', source: '', section: '' }); await reload(); })}>Add</Button>
          <Button isDisabled={busy || !draft.text || !draft.source || preview?.status === 'running'} onClick={() => act(() => start(draft))}>Try it first</Button>
        </Inline>
        {preview?.status === 'running' ? <Inline space="space.100" alignBlock="center"><Spinner size="small" /><Text>Trying this promise on all open work…</Text></Inline> : null}
        {preview?.status === 'done' ? (
          <Box xcss={panel}><Preview isNew result={preview} busy={busy} onCancel={clear} onSave={() => act(async () => { await invoke('applyPreview', { id: preview.id }); clear(); setDraft({ text: '', source: '', section: '' }); await reload(); })} /></Box>
        ) : null}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Import from a Confluence page</Heading>
        <Text size="small" color="color.text.subtle">Benar copies the promises it finds word for word, and flags them if the wording later disappears from the page. Benar has to be connected to Confluence on this site.</Text>
        <Inline space="space.100">
          <Textfield aria-label="Confluence page link" placeholder="https://…/wiki/spaces/…/pages/123456/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button isDisabled={busy || !url} onClick={() => act(async () => setFound((await invoke('extractFromPage', { url })).candidates))}>{busy ? 'Reading…' : 'Find promises'}</Button>
        </Inline>
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Find promises in pasted text</Heading>
        <Textfield aria-label="Document name" placeholder="Document name, e.g. Security Addendum v2" value={paste.source} onChange={(e) => setPaste({ ...paste, source: e.target.value })} />
        <TextArea aria-label="Document text" placeholder="Paste a DPA, security addendum or trust page" value={paste.text} onChange={(e) => setPaste({ ...paste, text: e.target.value })} />
        <Inline><Button isDisabled={busy || !paste.text || !paste.source} onClick={() => act(async () => setFound(await invoke('extractClaims', paste)))}>{busy ? 'Reading…' : 'Find promises'}</Button></Inline>
      </Stack>
    </Stack>
  );
}

export function Promises({ data, reload }) {
  const [editing, setEditing] = useState(null);
  const { busy, act, errorBox } = useAct();
  const claim = data.claims.find((c) => c.id === editing);
  const actions = (c) => (
    <ButtonGroup>
      <Button spacing="compact" isDisabled={busy} onClick={() => setEditing(c.id)}>Edit</Button>
      <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('deleteClaim', { id: c.id }); await reload(); })}>Remove</Button>
    </ButtonGroup>
  );
  return (
    <Stack space="space.300">
      {errorBox}
      {claim ? <EditPromise key={claim.id} claim={claim} close={() => setEditing(null)} reload={reload} /> : null}
      <DynamicTable
        rowsPerPage={20}
        head={head('Promise', 'Source', 'Standing', 'Customers', 'Work held', 'Owner', '')}
        rows={data.claims.map((c) => ({
          key: c.id,
          cells: [
            cell('t', <Text>{c.text}</Text>),
            cell('s', `${c.source} ${c.section || ''}`),
            cell('g', (
              <Stack space="space.050">
                <Lozenge appearance={STANDING[c.standing].appearance}>{STANDING[c.standing].label}</Lozenge>
                {c.status === 'revising' ? <Lozenge appearance="moved">Being revised</Lozenge> : null}
                {c.drifted ? <Lozenge appearance="moved">No longer on its page</Lozenge> : null}
              </Stack>
            )),
            cell('k', String(c.signed)),
            cell('w', c.cost.items ? `${c.cost.items} ${c.cost.items === 1 ? 'item' : 'items'}, ${c.cost.days} ${c.cost.days === 1 ? 'day' : 'days'}` : ''),
            cell('o', c.owner ? <User accountId={c.owner} /> : ''),
            cell('x', data.isAdmin ? actions(c) : ''),
          ],
        }))}
      />
      {data.isAdmin ? <AddPromises reload={reload} /> : <Text size="small" color="color.text.subtle">Only Jira admins can add or change promises.</Text>}
    </Stack>
  );
}

const CSV_HELP = 'Columns: name, annual value, notice days, documents (separate with ;) and optional terms, e.g. C02=60; C13=exempt. A customer with the same name is updated.';
const fromBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(String(b64).split(',').pop()), (c) => c.charCodeAt(0)));
const terms = (t, claims) => Object.entries(t || {}).map(([id, v]) => {
  const c = claims.find((x) => x.id === id);
  return `${c ? `${c.source} ${c.section || ''}`.trim() : id}: ${v.exempt ? 'exempt' : `${v.noticeDays} days`}`;
}).join(', ');

// Terms one customer negotiated for one promise.
function OwnTerms({ data, reload }) {
  const [term, setTerm] = useState({ noticeDays: '' });
  const { busy, act, errorBox } = useAct();
  const save = (exempt) => act(async () => { await invoke('setTerm', { customerId: term.customer.value, claimId: term.claim.value, noticeDays: term.noticeDays, exempt }); setTerm({ ...term, noticeDays: '' }); await reload(); });
  const ready = !busy && term.customer && term.claim;
  const wide = xcss({ width: '260px' });
  return (
    <Stack space="space.100">
      <Heading size="small">Set a customer's own terms</Heading>
      <Text size="small" color="color.text.subtle">For a customer who negotiated a different notice period for one promise, or never agreed to it. Save with no days to go back to the standard terms.</Text>
      {errorBox}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Box xcss={wide}><Select inputId="term-customer" placeholder="Customer" options={data.customers.map((c) => ({ label: c.name, value: c.id }))} onChange={(customer) => setTerm({ ...term, customer })} /></Box>
        <Box xcss={wide}><Select inputId="term-claim" placeholder="Promise" options={data.claims.map((c) => ({ label: `${c.source} ${c.section || ''} ${c.topic || ''}`, value: c.id }))} onChange={(claim) => setTerm({ ...term, claim })} /></Box>
        <Textfield aria-label="Notice in days" placeholder="Notice in days" value={term.noticeDays} onChange={(e) => setTerm({ ...term, noticeDays: e.target.value })} />
        <Button isDisabled={!ready} onClick={() => save(false)}>Save notice</Button>
        <Button appearance="subtle" isDisabled={!ready} onClick={() => save(true)}>Exempt</Button>
      </Inline>
    </Stack>
  );
}

export function Customers({ data, reload }) {
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState(null);
  const { busy, act, errorBox } = useAct();
  if (!data.isAdmin) return <Text>Only Jira admins can see which customers signed what.</Text>;
  const run = (text) => act(async () => { const r = await invoke('importCustomers', { csv: text }); setResult(r); if (r.saved) { setCsv(''); await reload(); } });
  const remove = (c) => <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => act(async () => { await invoke('deleteCustomer', { id: c.id }); await reload(); })}>Remove</Button>;
  return (
    <Stack space="space.300">
      {errorBox}
      <DynamicTable
        rowsPerPage={20}
        head={head('Customer', 'Annual value', 'Signed', 'Notice', 'Own terms', '')}
        rows={data.customers.map((c) => ({
          key: c.id,
          cells: [cell('n', c.name), cell('a', money(c.arr)), cell('d', (c.documents || []).join(', ')), cell('p', `${c.noticeDays} days`), cell('t', terms(c.terms, data.claims)), cell('x', remove(c))],
        }))}
      />
      {data.customers.length && data.claims.length ? <OwnTerms data={data} reload={reload} /> : null}
      <Stack space="space.100">
        <Heading size="small">Import customers from CSV</Heading>
        <Text size="small" color="color.text.subtle">{CSV_HELP}</Text>
        <FilePicker label="CSV file" onChange={(files) => { if (files[0]) run(fromBase64(files[0].data)); }} />
        <TextArea aria-label="CSV text" placeholder={'Name,Annual value,Notice days,Documents,Terms\nAcme,120000,30,DPA v3; Trust Center,C02=60'} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <Inline><Button isDisabled={busy || !csv.trim()} onClick={() => run(csv)}>Import</Button></Inline>
        {result?.errors.length ? <SectionMessage appearance="error" title="Nothing was imported"><Text>{result.errors.join(' ')}</Text></SectionMessage> : null}
        {result?.saved ? <SectionMessage appearance={result.unknown.length ? 'warning' : 'success'} title={`${result.saved} customers imported`}><Text>{result.unknown.length ? `No promise comes from: ${result.unknown.join(', ')}. Check the spelling of those document names.` : 'All their documents match promises on record.'}</Text></SectionMessage> : null}
      </Stack>
    </Stack>
  );
}
