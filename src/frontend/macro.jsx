import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Inline, Label, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Text, useConfig, useProductContext } from '@forge/react';
import { invoke } from '@forge/bridge';

const STANDING = {
  holds: { label: 'Holds', appearance: 'success' },
  changing: { label: 'Change announced', appearance: 'inprogress' },
  at_risk: { label: 'Under review', appearance: 'moved' },
  threatened: { label: 'Under review', appearance: 'moved' },
};

function Config() {
  const [sources, setSources] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('documentSources').then(setSources).catch((e) => setError(e.message)); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!sources) return <Spinner label="Loading documents" />;
  return (
    <>
      <Label labelFor="source">Document</Label>
      <Select inputId="source" name="source" options={sources.map((s) => ({ label: s, value: s }))} />
    </>
  );
}

function App() {
  const config = useConfig();
  const site = useProductContext()?.siteUrl || '';
  const source = config?.source?.value || config?.source;
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { if (source) invoke('documentStatus').then(setDoc).catch((e) => setError(e.message)); }, [source]);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!source) return <SectionMessage appearance="information"><Text>Edit this macro and choose a document.</Text></SectionMessage>;
  if (!doc) return <Spinner label="Loading promise status" />;
  if (!doc.found) return <SectionMessage appearance="warning"><Text>{`Benar has no promises from "${source}".`}</Text></SectionMessage>;
  const open = doc.promises.filter((p) => p.standing !== 'holds').length;
  return (
    <Stack space="space.150">
      <SectionMessage appearance={open ? 'warning' : 'success'} title={open ? `${open} of ${doc.promises.length} promises in ${source} are under review or changing` : `No planned work conflicts with the ${doc.promises.length} promises in ${source}`}>
        <Text>{doc.lastCheckedAt ? `Based on the work items Benar has checked. Last check: ${new Date(doc.lastCheckedAt).toLocaleString()}.` : 'No work item has been checked yet.'}</Text>
      </SectionMessage>
      {doc.promises.map((p) => (
        <Stack key={p.id} space="space.050">
          <Inline space="space.100" alignBlock="center">
            <Text weight="semibold">{p.section || p.topic}</Text>
            <Lozenge appearance={STANDING[p.standing].appearance}>{STANDING[p.standing].label}</Lozenge>
          </Inline>
          <Text>{p.text}</Text>
          {p.confirmedAt ? <Text size="small">{`Its owner confirmed on ${new Date(p.confirmedAt).toLocaleDateString()} that it is still what the company does.`}</Text> : null}
          {p.open ? <Text size="small">{`${p.open} open work item${p.open === 1 ? '' : 's'} in Jira would make this untrue if shipped as planned.`}</Text> : null}
          {p.items?.map((i) => <Text key={i.key} size="small"><Link href={`${site}/browse/${i.key}`} openNewTab>{i.key}</Link> {i.summary}</Text>)}
        </Stack>
      ))}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
ForgeReconciler.addConfig(<Config />);
