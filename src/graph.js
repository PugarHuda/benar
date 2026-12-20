import { kvs } from '@forge/kvs';
import { graph } from '@forge/teamwork-graph';
import { promiseObjects } from './check.js';
import { listClaims, listStates } from './store.js';

// An admin connects Benar under Connected apps → Benar → Connections; from then on promises go to Teamwork Graph.
export async function onConnectionChange(req) {
  const r = req?.body || req || {};
  if (r.action === 'DELETED') {
    // Atlassian deletes what the connection sent.
    await kvs.delete('meta:graph');
    return { success: true, message: 'Benar stopped sending promises to Teamwork Graph.' };
  }
  await kvs.set('meta:graph', { connectionId: r.connectionId, sent: [] });
  const sent = await syncGraph().catch((e) => ({ error: e.message }));
  return { success: true, message: `Benar sends its promises to Teamwork Graph${sent?.error ? `; first send failed: ${sent.error}` : ''}.` };
}

// Sends every promise again, and deletes those removed since: mirror sync.
// ponytail: whole set each time; fine for a few hundred promises (100 per call, 1,500 a minute), send only changes past that.
export async function syncGraph() {
  const meta = await kvs.get('meta:graph');
  if (!meta?.connectionId) return { skipped: 'not connected' };
  const [claims, states, page] = await Promise.all([listClaims(), listStates(), kvs.get('meta:page')]);
  const objects = promiseObjects(claims, states, page);
  let accepted = 0;
  const rejected = [];
  for (let i = 0; i < objects.length; i += 100) {
    const res = await graph.setObjects({ connectionId: meta.connectionId, objects: objects.slice(i, i + 100) });
    if (!res.success) throw new Error(res.error || 'Teamwork Graph refused the promises');
    accepted += res.results?.accepted?.length || 0;
    rejected.push(...(res.results?.rejected || []));
  }
  const ids = objects.map((o) => o.id);
  const gone = (meta.sent || []).filter((id) => !ids.includes(id));
  for (let i = 0; i < gone.length; i += 100) await graph.deleteObjectsByExternalId({ connectionId: meta.connectionId, objectType: 'atlassian:document', externalIds: gone.slice(i, i + 100) });
  await kvs.set('meta:graph', { ...meta, sent: ids, at: new Date().toISOString(), accepted, rejected: rejected.length });
  if (rejected.length) console.warn('Teamwork Graph rejected', JSON.stringify(rejected).slice(0, 1500));
  return { accepted, rejected: rejected.length, deleted: gone.length };
}
