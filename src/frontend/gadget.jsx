// Jira dashboard gadget: how many promises hold and which work items wait for a decision, for one space or all.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Inline, Label, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Strong, Text, useProductContext } from '@forge/react';
import { invoke, view } from '@forge/bridge';
import { money } from './common.jsx';

const spaceOf = (key) => key.split('-')[0];

function Edit({ data, config }) {
  const spaces = [...new Set(data.items.map((s) => spaceOf(s.issueKey)))].sort();
  const options = [{ label: 'All spaces', value: '' }, ...spaces.map((k) => ({ label: k, value: k }))];
  const [space, setSpace] = useState(options.find((o) => o.value === (config.space || '')) || options[0]);
  return (
    <Stack space="space.100">
      <Label labelFor="gadget-space">Space</Label>
      <Select inputId="gadget-space" options={options} value={space} onChange={setSpace} />
      <Button appearance="primary" onClick={() => view.submit({ space: space.value })}>Save</Button>
    </Stack>
  );
}

function Gadget() {
  const context = useProductContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('registerView').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data || !context) return <Spinner label="Loading Benar" />;
  const config = context.extension?.gadgetConfiguration || {};
  if (context.extension?.entryPoint === 'edit') return <Edit data={data} config={config} />;
  if (!data.claims.length) return <Text>No promises recorded yet. Add them on the Benar page.</Text>;
  const open = data.items.filter((s) => s.open && (!config.space || spaceOf(s.issueKey) === config.space));
  return (
    <Stack space="space.100">
      <Text>
        <Strong>{`${data.standing.score}%`}</Strong>{' of promises hold · '}
        <Strong>{String(open.length)}</Strong>{open.length === 1 ? ' work item ' : ' work items '}{config.space ? `in ${config.space} ` : ''}{open.length === 1 ? 'waits for a decision' : 'wait for a decision'}
        {config.space ? null : <>{' · '}<Strong>{money(data.atRisk.arr)}</Strong>{' contract value at risk'}</>}
      </Text>
      {open.slice(0, 5).map((s) => (
        // The label on its own line: next to a long title the row squeezes it to "Bre...".
        <Stack key={s.issueKey} space="space.050">
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance={s.impact === 'major' ? 'removed' : 'moved'}>{s.impact === 'major' ? 'Breaks a promise' : 'At risk'}</Lozenge>
            {s.overdue ? <Text size="small" color="color.text.danger">{`${s.waitedDays} days`}</Text> : null}
          </Inline>
          <Link href={`/browse/${s.issueKey}`}>{`${s.issueKey} ${s.summary || ''}`}</Link>
        </Stack>
      ))}
      {open.length > 5 ? <Text size="small" color="color.text.subtle">{`And ${open.length - 5} more on the Benar page.`}</Text> : null}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Gadget /></React.StrictMode>);
