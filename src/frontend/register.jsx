import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, EmptyState, Heading, Inline, Link, Lozenge, SectionMessage, Select, Spinner, Stack,
  Tab, TabList, TabPanel, Tabs, Text, TextArea, Textfield, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const stat = xcss({ backgroundColor: 'color.background.neutral', borderRadius: 'border.radius', padding: 'space.150', minWidth: '160px' });

function Stat({ label, value, tone }) {
  return (
    <Box xcss={stat}>
      <Text size="small" color="color.text.subtle">{label}</Text>
      <Heading size="large" color={tone}>{value}</Heading>
    </Box>
  );
}

function AtRisk({ items }) {
  if (!items.length) return <EmptyState header="No work item affects a promise yet" description="Benar checks every new and edited work item. Findings show up here." />;
  return (
    <DynamicTable
      head={{ cells: [{ key: 'i', content: 'Work item' }, { key: 'f', content: 'Promises' }, { key: 'c', content: 'Customers' }, { key: 'v', content: 'Contract value' }, { key: 's', content: 'Status' }] }}
      rows={items.map((s) => {
        const open = s.findings.filter((f) => f.verdict !== 'unsure' && !f.decision).length;
        return {
          key: s.issueKey,
          cells: [
            { key: 'i', content: <Link href={`/browse/${s.issueKey}`}>{`${s.issueKey} ${s.summary || ''}`}</Link> },
            { key: 'f', content: s.findings.map((f) => `${f.claim?.source || ''} ${f.claim?.section || ''}`).join(', ') },
            { key: 'c', content: String(s.total.count) },
            { key: 'v', content: money(s.total.arr) },
            { key: 's', content: open ? <Lozenge appearance="removed">{`${open} open`}</Lozenge> : <Lozenge appearance="success">Decided</Lozenge> },
          ],
        };
      })}
    />
  );
}

function Promises({ claims, customers, reload, isAdmin }) {
  const [draft, setDraft] = useState({ text: '', source: '', section: '', topic: '' });
  const [paste, setPaste] = useState({ text: '', source: '' });
  const [candidates, setCandidates] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const act = async (fn) => { setBusy(true); setError(null); try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const signed = (c) => customers.filter((cu) => (cu.documents || []).includes(c.source)).length;

  return (
    <Stack space="space.300">
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      <DynamicTable
        rowsPerPage={20}
        head={{ cells: [{ key: 't', content: 'Promise' }, { key: 's', content: 'Source' }, { key: 'k', content: 'Customers' }, { key: 'x', content: '' }] }}
        rows={claims.map((c) => ({
          key: c.id,
          cells: [
            { key: 't', content: <Stack space="space.050"><Text>{c.text}</Text>{c.status === 'revising' ? <Lozenge appearance="moved">Being revised</Lozenge> : null}</Stack> },
            { key: 's', content: `${c.source} ${c.section || ''}` },
            { key: 'k', content: String(signed(c)) },
            { key: 'x', content: !isAdmin ? '' : <Button appearance="subtle" spacing="compact" onClick={() => act(async () => { await invoke('deleteClaim', { id: c.id }); await reload(); })}>Remove</Button> },
          ],
        }))}
      />
      {!isAdmin ? <Text size="small" color="color.text.subtle">Only Jira admins can add or change promises.</Text> : null}
      {isAdmin ? <Stack space="space.100">
        <Heading size="small">Add a promise</Heading>
        <TextArea placeholder="The exact wording, e.g. Customer data is stored only in the EU." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <Inline space="space.100">
          <Textfield placeholder="Document, e.g. DPA v3" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} />
          <Textfield placeholder="Section, e.g. §4.2" value={draft.section} onChange={(e) => setDraft({ ...draft, section: e.target.value })} />
          <Button appearance="primary" isDisabled={busy || !draft.text || !draft.source} onClick={() => act(async () => { await invoke('saveClaim', draft); setDraft({ text: '', source: '', section: '', topic: '' }); await reload(); })}>Add</Button>
        </Inline>
      </Stack> : null}
      {isAdmin ? <Stack space="space.100">
        <Heading size="small">Find promises in a document</Heading>
        <Text size="small" color="color.text.subtle">Paste a DPA, security addendum or trust page. Benar proposes the promises it finds, copied word for word; you choose which to keep.</Text>
        <Textfield placeholder="Document name, e.g. Security Addendum v2" value={paste.source} onChange={(e) => setPaste({ ...paste, source: e.target.value })} />
        <TextArea placeholder="Paste the document text" value={paste.text} onChange={(e) => setPaste({ ...paste, text: e.target.value })} />
        <Button isDisabled={busy || !paste.text || !paste.source} onClick={() => act(async () => setCandidates(await invoke('extractClaims', paste)))}>{busy ? 'Reading…' : 'Find promises'}</Button>
        {candidates.map((c, i) => (
          <Inline key={i} space="space.100" alignBlock="center" spread="space-between">
            <Text>{`${c.section ? c.section + ' · ' : ''}${c.text}`}</Text>
            <Button spacing="compact" onClick={() => act(async () => { await invoke('saveClaim', c); setCandidates(candidates.filter((_, j) => j !== i)); await reload(); })}>Keep</Button>
          </Inline>
        ))}
      </Stack> : null}
    </Stack>
  );
}

function Customers({ customers }) {
  return (
    <DynamicTable
      head={{ cells: [{ key: 'n', content: 'Customer' }, { key: 'a', content: 'Annual value' }, { key: 'd', content: 'Signed' }, { key: 'p', content: 'Notice' }] }}
      rows={customers.map((c) => ({
        key: c.id,
        cells: [
          { key: 'n', content: c.name },
          { key: 'a', content: money(c.arr) },
          { key: 'd', content: (c.documents || []).join(', ') },
          { key: 'p', content: `${c.noticeDays} days` },
        ],
      }))}
    />
  );
}

function Sample({ hasData, reload }) {
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [state, setState] = useState(null);
  useEffect(() => { invoke('listProjects').then(setProjects).catch(() => setProjects([])); }, []);
  const load = async () => {
    setState('loading');
    try {
      const r = await invoke('loadSample', { projectKey: project?.value });
      setState(r.created.length ? `Created ${r.created.join(', ')}. Benar checks them in the background; open one in a minute or two.` : 'Sample promises and customers loaded.');
      await reload();
    } catch (e) { setState(e.message); }
  };
  return (
    <SectionMessage appearance="discovery" title={hasData ? 'Sample data' : 'Try Benar with sample data'}>
      <Stack space="space.100">
        <Text>Loads 18 promises and 12 customers of a fictional company, Lumen Analytics, and creates 6 ordinary-looking work items in the space you pick.</Text>
        <Inline space="space.100" alignBlock="center">
          <Box xcss={xcss({ width: '260px' })}>
            <Select placeholder="Space for sample work items" options={projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))} onChange={setProject} />
          </Box>
          <Button appearance="primary" onClick={load} isDisabled={state === 'loading'}>Load sample</Button>
          {hasData ? <Button appearance="subtle" onClick={async () => { await invoke('removeSample'); await reload(); setState('Sample promises and customers removed.'); }}>Remove sample promises</Button> : null}
        </Inline>
        {state && state !== 'loading' ? <Text>{state}</Text> : null}
      </Stack>
    </SectionMessage>
  );
}

function App() {
  const [data, setData] = useState(null);
  const reload = () => invoke('registerView').then(setData);
  useEffect(() => { reload(); }, []);
  if (!data) return <Spinner label="Loading promises" />;
  return (
    <Stack space="space.300">
      <Stack space="space.050">
        <Text color="color.text.subtle">The promises your company has made to customers, and the work that would make them untrue.</Text>
      </Stack>
      <Inline space="space.200" shouldWrap>
        <Stat label="Promises tracked" value={String(data.claims.length)} />
        <Stat label="Work items with open findings" value={String(data.items.filter((s) => s.findings.some((f) => f.verdict !== 'unsure' && !f.decision)).length)} />
        <Stat label="Customers affected" value={String(data.atRisk.count)} />
        <Stat label="Contract value at risk" value={money(data.atRisk.arr)} tone={data.atRisk.arr ? 'color.text.warning.inverse' : undefined} />
      </Inline>
      {data.isAdmin ? <Sample hasData={data.claims.length > 0} reload={reload} /> : null}
      <Tabs id="benar-tabs">
        <TabList>
          <Tab>At risk</Tab>
          <Tab>{`Promises (${data.claims.length})`}</Tab>
          <Tab>{`Customers (${data.customers.length})`}</Tab>
        </TabList>
        <TabPanel><Box xcss={xcss({ paddingTop: 'space.200', width: '100%' })}><AtRisk items={data.items} /></Box></TabPanel>
        <TabPanel><Box xcss={xcss({ paddingTop: 'space.200', width: '100%' })}><Promises claims={data.claims} customers={data.customers} reload={reload} isAdmin={data.isAdmin} /></Box></TabPanel>
        <TabPanel><Box xcss={xcss({ paddingTop: 'space.200', width: '100%' })}><Customers customers={data.customers} /></Box></TabPanel>
      </Tabs>
      <Text size="small" color="color.text.subtle">{`Checks today: ${data.usedToday} of ${data.limit}.`}</Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
