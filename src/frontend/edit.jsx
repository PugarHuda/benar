// The tabs that change things: promises and customers.
import React, { useEffect, useState } from 'react';
import {
  Box, Button, ButtonGroup, DynamicTable, FilePicker, Heading, Inline, Label, Link, Lozenge, SectionMessage, Spinner, Stack, Text, TextArea, Textfield, User, UserPicker,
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
function Preview({ result, busy, onSave, onCancel }) {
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
      <Heading size="small">With the new wording</Heading>
      {result.stopped ? <SectionMessage appearance="warning"><Text>{`Not every work item was tried: ${result.stopped}`}</Text></SectionMessage> : null}
      {list('become safe', 'success', safe)}
      {list('start to conflict', 'removed', broken)}
      {list('still conflict', 'moved', same)}
      <Text color="color.text.subtle">{`Tried on ${rows.length} open work items. ${rows.length - safe.length - broken.length - same.length} are not affected either way.`}</Text>
      <Inline><ButtonGroup>
        <Button appearance="primary" isDisabled={busy} onClick={onSave}>Save this wording</Button>
        <Button appearance="subtle" onClick={onCancel}>Keep the old wording</Button>
      </ButtonGroup></Inline>
    </Stack>
  );
}

function EditPromise({ claim, close, reload }) {
  const [draft, setDraft] = useState({ ...claim, regions: (claim.regions || []).join(', ') });
  const [preview, setPreview] = useState(null);
  const { busy, act, errorBox } = useAct();
  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });
  const payload = () => ({ id: claim.id, text: draft.text, source: draft.source, section: draft.section, topic: draft.topic, owner: draft.owner, regions: draft.regions.split(',').map((r) => r.trim()).filter(Boolean) });
  const reworded = draft.text.trim() !== claim.text;

  useEffect(() => {
    if (preview?.status !== 'running') return undefined;
    const t = setInterval(() => invoke('previewResult', { id: preview.id }).then((r) => { if (r?.status === 'done') setPreview(r); }).catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [preview]);

  const startPreview = () => act(async () => { const { id } = await invoke('previewClaim', { claim: payload() }); setPreview({ id, status: 'running' }); });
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
          <Stack><Label labelFor="edit-regions">Allowed cloud regions (optional)</Label><Textfield id="edit-regions" placeholder="eu-central-1, eu-west-1" value={draft.regions} onChange={set('regions')} /></Stack>
        </Inline>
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
        <Text size="small" color="color.text.subtle">A new promise is checked against all open work right away.</Text>
        <TextArea aria-label="Promise wording" placeholder="The exact wording, e.g. Customer data is stored only in the EU." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <Inline space="space.100">
          <Textfield aria-label="Document" placeholder="Document, e.g. DPA v3" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} />
          <Textfield aria-label="Section" placeholder="Section, e.g. §4.2" value={draft.section} onChange={(e) => setDraft({ ...draft, section: e.target.value })} />
          <Button appearance="primary" isDisabled={busy || !draft.text || !draft.source} onClick={() => act(async () => { await invoke('addClaim', { claim: draft }); setDraft({ text: '', source: '', section: '' }); await reload(); })}>Add</Button>
        </Inline>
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
        head={head('Promise', 'Source', 'Standing', 'Customers', 'Owner', '')}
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
const terms = (t) => Object.entries(t || {}).map(([id, v]) => (v.exempt ? `${id}: exempt` : `${id}: ${v.noticeDays} days`)).join(', ');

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
          cells: [cell('n', c.name), cell('a', money(c.arr)), cell('d', (c.documents || []).join(', ')), cell('p', `${c.noticeDays} days`), cell('t', terms(c.terms)), cell('x', remove(c))],
        }))}
      />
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
