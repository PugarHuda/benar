// The form for the Jira Automation step: which work item, and whether to stop the rule.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Checkbox, Label, Stack, Text, Textfield } from '@forge/react';
import { view } from '@forge/bridge';

function Config() {
  const [form, setForm] = useState({ issueKey: '{{issue.key}}', stopIfBroken: false });
  useEffect(() => {
    view.getContext().then((c) => {
      const saved = c.extension?.data?.inputs || c.extension?.inputs || {};
      const next = { issueKey: saved.issueKey || '{{issue.key}}', stopIfBroken: saved.stopIfBroken === true || saved.stopIfBroken === 'true' };
      setForm(next);
      view.submit(next);
    });
  }, []);
  const change = (patch) => { const next = { ...form, ...patch }; setForm(next); view.submit(next); };
  return (
    <Stack space="space.150">
      <Text>Reads Benar's last check of the work item: no AI call and no check budget. Later steps can use {'{{fetchedBenarPromisecheck.status}}'}, .openFindings, .promises and .checkedAt.</Text>
      <Label labelFor="benar-key">Work item</Label>
      <Textfield id="benar-key" value={form.issueKey} onChange={(e) => change({ issueKey: e.target.value })} />
      <Checkbox label="Stop the rule while the work item would make a promise untrue and nobody has decided" isChecked={form.stopIfBroken} onChange={(e) => change({ stopIfBroken: e.target.checked })} />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Config /></React.StrictMode>);
