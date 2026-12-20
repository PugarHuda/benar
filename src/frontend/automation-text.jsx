// The form for the Jira Automation step that checks any text, such as release notes or a deployment description.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Checkbox, Label, Stack, Text, TextArea } from '@forge/react';
import { view } from '@forge/bridge';

function Config() {
  const [form, setForm] = useState({ text: '', stopIfAtRisk: false });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    view.getContext().then((c) => {
      const saved = c.extension?.data?.inputs || c.extension?.inputs || {};
      const next = { text: saved.text || '', stopIfAtRisk: saved.stopIfAtRisk === true || saved.stopIfAtRisk === 'true' };
      setForm(next);
      setLoaded(true);
      view.submit(next);
    });
  }, []);
  const change = (patch) => { const next = { ...form, ...patch }; setForm(next); view.submit(next); };
  // The field keeps what is typed (defaultValue); it is saved when the field is left. A controlled field lost keys in the Automation editor.
  const type = (patch) => setForm({ ...form, ...patch });
  if (!loaded) return null;
  return (
    <Stack space="space.150">
      <Text>Checks the text against the limits in your promises (regions, vendors, TLS versions): rules only, no AI call and no check budget. Later steps can use {'{{fetchedBenarTextcheck.status}}'}, .promises and .names.</Text>
      <Label labelFor="benar-text">Text to check</Label>
      <TextArea id="benar-text" defaultValue={form.text} placeholder="{{version.description}} or {{deployment.name}}" onChange={(e) => type({ text: e.target.value })} onBlur={() => view.submit(form)} />
      <Checkbox label="Stop the rule when the text names something a promise does not allow" isChecked={form.stopIfAtRisk} onChange={(e) => change({ stopIfAtRisk: e.target.checked })} />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><Config /></React.StrictMode>);
