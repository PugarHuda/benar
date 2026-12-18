import React, { useState } from 'react';
import { Box, Heading, SectionMessage, Text, xcss } from '@forge/react';

export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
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
