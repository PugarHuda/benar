import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text, Textfield, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';
import { Stat, money, useAct } from './common.jsx';
import { WorkItems, Documents, Questionnaire, Audit, Accuracy } from './tabs.jsx';
import { Promises, Customers } from './edit.jsx';

function Footer({ data, reload }) {
  const { busy, act, errorBox } = useAct();
  const [day, setDay] = useState('');
  const [note, setNote] = useState(null);
  const failed = data.failedToday || [];
  return (
    <Stack space="space.100">
      {errorBox}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text size="small" color="color.text.subtle">{`Checks today: ${data.usedToday} of ${data.limit}.${failed.length ? ` Failed today: ${failed.slice(0, 5).join(', ')}${failed.length > 5 ? ` and ${failed.length - 5} more` : ''}. Their gate stays closed until a check passes.` : ''}`}</Text>
        {failed.length && data.isAdmin ? <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => { const r = await invoke('recheckFailed'); setNote(`Checking ${r.queued} again in the background.`); await reload(); })}>Check them again</Button> : null}
      </Inline>
      {data.dev && data.isAdmin ? (
        <Inline space="space.100" alignBlock="center">
          <Box xcss={xcss({ width: '200px' })}><Textfield placeholder="Monday, YYYY-MM-DD" onChange={(e) => setDay(e.target.value)} /></Box>
          <Button spacing="compact" isDisabled={busy || !day} onClick={() => act(async () => { await invoke('runDigest', { day }); setNote(`Digest sent as of ${day}.`); })}>Send the Monday digest (development)</Button>
        </Inline>
      ) : null}
      {note ? <Text size="small">{note}</Text> : null}
    </Stack>
  );
}

function Sample({ hasData, reload, refresh, projects }) {
  const [project, setProject] = useState(null);
  const [message, setMessage] = useState(null);
  const [looks, setLooks] = useState(0); // the checks run in the background: look again every 5 seconds for a minute
  useEffect(() => {
    if (!looks) return undefined;
    const t = setTimeout(() => { refresh(); setLooks(looks - 1); }, 5000);
    return () => clearTimeout(t);
  }, [looks]);
  const { busy, act, errorBox } = useAct();
  const load = () => act(async () => {
    const r = await invoke('loadSample', { projectKey: project?.value });
    const kept = r.added ? '' : ' The sample promises and customers were already here and are kept as they are.';
    setMessage(r.created.length ? `Created ${r.created.join(', ')}. Benar is checking them now. Findings appear under Work items within a minute.${kept}` : r.added ? 'Sample promises and customers loaded.' : kept.trim());
    if (r.created.length) setLooks(12);
    await reload();
  });
  return (
    <SectionMessage appearance="discovery" title={hasData ? 'Sample data' : 'Try Benar with sample data'}>
      <Stack space="space.100">
        <Text>Loads 18 promises and 12 customers of a fictional company, Lumen Analytics, and creates 6 ordinary-looking work items in the space you pick.</Text>
        <Inline space="space.100" alignBlock="center">
          <Box xcss={xcss({ width: '260px' })}><Select inputId="sample-space" placeholder="Space for sample work items" options={projects} onChange={setProject} /></Box>
          <Button appearance="primary" onClick={load} isDisabled={busy}>Load sample</Button>
          {hasData ? <Button appearance="subtle" isDisabled={busy} onClick={() => act(async () => { await invoke('removeSample'); await reload(); setMessage('Sample promises and customers removed.'); })}>Remove sample promises</Button> : null}
        </Inline>
        {errorBox}
        {message ? <Text>{message}</Text> : null}
      </Stack>
    </SectionMessage>
  );
}

const tab = xcss({ paddingTop: 'space.200', width: '100%' });

// One path through Benar for a first visit; the steps Benar can see tick themselves.
function StartHere({ data }) {
  const [shown, setShown] = useState(null); // null: Benar decides, below
  const held = data.items.find((s) => s.open);
  const steps = [
    ['Load promises: the sample data, a contract PDF or a Confluence page (Promises tab).', data.claims.length > 0],
    [held ? <Text>Open a work item that breaks one, <Link href={`/browse/${held.issueKey}`}>{held.issueKey}</Link>, and see the promise, the customers and the contract value behind it.</Text> : 'Open a work item that breaks one and see the promise, the customers and the contract value behind it.', null],
    ['Decide: change the design, notify customers, revise the promise, or not affected. Every decision lands in the audit trail.', data.items.some((s) => !s.open && s.promises?.length)],
    ['Write a work item of your own in that space. Benar checks it within seconds.', null],
    ['Answer a security questionnaire from the promises on record (Questionnaire tab).', null],
    ['Put the Benar promise gate on a workflow, and try to move a held work item to Done. To watch before it holds anything, switch it to warn only on the Audit trail tab.', null],
  ];
  // Once promises are loaded and a decision is made, the red box above says the same thing: fold the list away.
  const done = steps.filter(([, d]) => d).length;
  if (!(shown ?? done < 2)) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Text color="color.text.subtle">{`Start here: ${done} of ${steps.length} steps done.`}</Text>
        <Button appearance="subtle" spacing="compact" onClick={() => setShown(true)}>Show the steps</Button>
      </Inline>
    );
  }
  return (
    <Box xcss={xcss({ backgroundColor: 'color.background.neutral.subtle', borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius', padding: 'space.200' })}>
      <Stack space="space.100">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="small">Start here</Heading>
          <Button appearance="subtle" spacing="compact" onClick={() => setShown(false)}>Hide</Button>
        </Inline>
        {steps.map(([what, done], n) => (
          <Inline key={n} space="space.100" alignBlock="center">
            <Text>{`${n + 1}.`}</Text>
            {typeof what === 'string' ? <Text>{what}</Text> : what}
            {done ? <Lozenge appearance="success">Done</Lozenge> : null}
          </Inline>
        ))}
      </Stack>
    </Box>
  );
}

// What is at stake, first: the money, the renewal that comes first, and the one work item to open.
function Headline({ data }) {
  const top = data.items.find((s) => s.open); // items come sorted: open first, then impact, then contract value
  const [answer, setAnswer] = useState(null);
  const [proof, setProof] = useState(null);
  const { busy, act, errorBox } = useAct();
  if (!top || !data.summary) return data.summary ? <Text>{data.summary}</Text> : null;
  const title = data.atRisk.arr ? `${money(data.atRisk.arr)} a year of contracts is at stake` : 'Open work would break promises on record';
  return (
    <SectionMessage appearance="error" title={title}>
      <Stack space="space.100">
        <Text>{data.summary}</Text>
        <Text>Start with <Link href={`/browse/${top.issueKey}`}>{`${top.issueKey}${top.summary ? ` ${top.summary}` : ''}`}</Link>{`: ${top.promises.length === 1 ? `it breaks ${top.promises[0]}` : `it breaks ${top.promises.length} promises`}${top.total?.count ? `, signed by ${top.total.count} customer${top.total.count === 1 ? '' : 's'}` : ''}.`}</Text>
        <Inline space="space.100" alignBlock="center">
          <Button spacing="compact" isDisabled={busy} onClick={() => act(async () => setAnswer(await invoke('askGate', { issueKey: top.issueKey })))}>{`Ask the gate about ${top.issueKey}`}</Button>
          <Text size="small" color="color.text.subtle">What Jira would hear if someone moved it to Done now. Nothing moves.</Text>
        </Inline>
        {errorBox}
        {answer ? <Text>{answer.holds ? `The gate says no: "${answer.message}"` : answer.message ? `Warn only, so the gate lets it through and records: ${answer.message}` : 'The gate lets it through.'}{answer.holds ? ' Add the Benar promise gate to the move to Done in the workflow, and Jira shows this when anyone, or any bot, tries it.' : ''}</Text> : null}
        {answer?.holds ? <Inline space="space.100" alignBlock="center"><Button spacing="compact" appearance="subtle" isDisabled={busy} onClick={() => act(async () => setProof(await invoke('proveGate', { issueKey: top.issueKey })))}>Prove it: try the move</Button><Text size="small" color="color.text.subtle">Asks Jira, as you, to move it to Done, through a move the gate has run on.</Text></Inline> : null}
        {proof ? <Text>{proof.tried ? (proof.refused ? `Jira refused "${proof.transition}": ${proof.message}` : proof.message) : proof.message}</Text> : null}
      </Stack>
    </SectionMessage>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState(null);
  const refresh = () => invoke('registerView').then(setData).catch(() => {}); // the page already shows something: keep it
  const reload = () => invoke('registerView').then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    reload();
    invoke('listProjects').then((list) => setProjects(list.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key })))).catch(() => {});
  }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading promises" />;
  return (
    <Stack space="space.300">
      <Text color="color.text.subtle">The promises your company has made to customers, and the work that would make them untrue.</Text>
      <Inline space="space.200" shouldWrap>
        <Stat label="Promises that hold" value={data.claims.length ? `${data.standing.score}%` : '–'} />
        <Stat label="Work items with open findings" value={String(data.items.filter((s) => s.open).length)} />
        <Stat label="Customers affected" value={String(data.atRisk.count)} />
        <Stat label="Contract value at risk" value={money(data.atRisk.arr)} tone={data.atRisk.arr ? 'color.text.danger' : undefined} />
      </Inline>
      <Headline data={data} />
      {/* An empty site has one thing to do first: load promises. */}
      {data.isAdmin && !data.claims.length ? <Sample hasData={false} reload={reload} refresh={refresh} projects={projects} /> : null}
      {data.isAdmin ? <StartHere data={data} /> : null}
      <Tabs id="benar-tabs">
        <TabList>
          <Tab>Work items</Tab>
          <Tab>{`Promises (${data.claims.length})`}</Tab>
          <Tab>Documents</Tab>
          <Tab>Customers</Tab>
          <Tab>Questionnaire</Tab>
          <Tab>Audit trail</Tab>
          <Tab>Accuracy</Tab>
        </TabList>
        <TabPanel><Box xcss={tab}><WorkItems data={data} projects={projects} reload={reload} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Promises data={data} reload={reload} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Documents data={data} reload={reload} projects={projects} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Customers data={data} reload={reload} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Questionnaire data={data} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Audit data={data} /></Box></TabPanel>
        <TabPanel><Box xcss={tab}><Accuracy data={data} reload={reload} /></Box></TabPanel>
      </Tabs>
      {data.isAdmin && data.claims.length ? <Sample hasData reload={reload} refresh={refresh} projects={projects} /> : null}
      <Footer data={data} reload={reload} />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
