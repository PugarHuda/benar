// Jira dashboard gadget: how many promises hold and which work items wait for a decision.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Strong, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
import { money } from './common.jsx';

function Gadget() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('registerView').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading Benar" />;
  if (!data.claims.length) return <Text>No promises recorded yet. Add them on the Benar page.</Text>;
  const open = data.items.filter((s) => s.open);
  return (
    <Stack space="space.100">
      <Inline space="space.200" shouldWrap>
        <Text><Strong>{`${data.standing.score}%`}</Strong> of promises hold</Text>
        <Text><Strong>{String(open.length)}</Strong> work items wait for a decision</Text>
        <Text><Strong>{money(data.atRisk.arr)}</Strong> contract value at risk</Text>
      </Inline>
      {open.slice(0, 5).map((s) => (
        <Inline key={s.issueKey} space="space.100" alignBlock="center">
          <Lozenge appearance={s.impact === 'major' ? 'removed' : 'moved'}>{s.impact === 'major' ? 'Breaks' : 'At risk'}</Lozenge>
          <Link href={`/browse/${s.issueKey}`}>{`${s.issueKey} ${s.summary || ''}`}</Link>
          {s.overdue ? <Text size="small" color="color.text.danger">{`${s.waitedDays} days`}</Text> : null}
        </Inline>
      ))}
      {open.length > 5 ? <Text size="small" color="color.text.subtle">{`And ${open.length - 5} more on the Benar page.`}</Text> : null}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Gadget /></React.StrictMode>);
