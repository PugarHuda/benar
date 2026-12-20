import React, { useState } from 'react';
import { Box, Button, CodeBlock, Heading, Inline, SectionMessage, Select, Stack, Text, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';

// FileCard's onDownload: save the file from the app's own frame. Returning the Blob, as the docs allow, did not
// start a download in Jira on 20 Dec 2026; the Blob is still returned where the frame has no document.
export const saveFile = (fileName, blob) => {
  if (typeof document === 'undefined') return blob;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return undefined;
};
export const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
// null: the value of fewer than 3 customers, hidden from people who may not see their names.
export const money = (n) => (n == null ? 'Hidden (under 3 customers)' : `$${Math.round(n).toLocaleString('en-US')}`);
export const panel = xcss({ borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius', padding: 'space.200' });
export const cell = (key, content) => ({ key, content });
export const head = (...names) => ({ cells: names.map((n, i) => cell(`h${i}`, n)) });

// Runs an async action, keeps the buttons disabled meanwhile and shows what went wrong.
export function useAct() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const act = async (fn) => { setBusy(true); setError(null); try { await fn(); } catch (e) { setError(e.message.replace(/^There was an error invoking the function - /, '')); } finally { setBusy(false); } };
  return { busy, act, errorBox: error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null };
}

const stat = xcss({ backgroundColor: 'color.background.neutral', borderRadius: 'border.radius', padding: 'space.150', minWidth: '160px' });
export function Stat({ label, value, tone }) {
  return (
    <Box xcss={stat}>
      <Text size="small" color="color.text.subtle">{label}</Text>
      <Heading size="large" color={tone}>{value}</Heading>
    </Box>
  );
}

// Admins record a customer that objected to the notice; it leaves the rollout until a way forward is agreed.
export function Objection({ s, reload }) {
  const [pick, setPick] = useState(null);
  const { busy, act, errorBox } = useAct();
  const r = s.rollout;
  if (!r?.now?.ids) return null; // names and ids reach admins only
  const objected = new Set(r.objected.ids);
  const options = [...r.steps.flatMap((x) => x.ids.map((id, n) => ({ value: id, label: x.names[n] }))), ...r.objected.ids.map((id, n) => ({ value: id, label: `${r.objected.names[n]} (objected)` }))];
  return (
    <Stack space="space.050">
      {errorBox}
      {r.objected.count ? <Text size="small" color="color.text.danger">{`Objected: ${r.objected.names.join(', ')}`}</Text> : null}
      <Inline space="space.050" alignBlock="center">
        <Box xcss={xcss({ width: '200px' })}><Select inputId={`objection-${s.issueKey}`} placeholder="Customer" spacing="compact" options={options} onChange={setPick} /></Box>
        <Button spacing="compact" isDisabled={busy || !pick} onClick={() => act(async () => { await invoke('toggleObjection', { issueKey: s.issueKey, customerId: pick.value }); await reload(); })}>{pick && objected.has(pick.value) ? 'Settled' : 'Objected'}</Button>
      </Inline>
    </Stack>
  );
}


// The rollout as a flagd (OpenFeature) flag to paste into the team's flag setup. Admins only: it names customers.
export function FlagExport({ flag }) {
  const [open, setOpen] = useState(false);
  if (!flag) return null;
  return (
    <Stack space="space.050">
      <Button appearance="subtle" spacing="compact" onClick={() => setOpen(!open)}>{open ? 'Hide feature flag' : 'Rollout as a feature flag'}</Button>
      {open ? <Text size="small" color="color.text.subtle">flagd (OpenFeature) format. Pass the customer name as recorded in Benar as `customer`; customers that objected stay off.</Text> : null}
      {open ? <CodeBlock language="json" text={flag} /> : null}
    </Stack>
  );
}
