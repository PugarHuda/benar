// Set 3: 12 planned changes against the 18 sample promises, where the plan is spread over the work item, its comments
// and its subtasks, or written in Indonesian. Labels were written and committed before the first model run.
// The text has the same shape the model sees in Jira: the work item, then what comments and subtasks add.
const talk = (comments, subtasks) => [
  comments && `Comments since then, oldest first. A later comment can change the plan above:\n${comments}`,
  subtasks && `More about this plan:\nSubtasks:\n${subtasks.map((s) => `- ${s}`).join('\n')}`,
].filter(Boolean).join('\n\n');
const item = (title, body, comments, subtasks) => `${title}\n\n${body}${comments || subtasks ? `\n\n${talk(comments, subtasks)}` : ''}`;

export const CONTEXT_CASES = [
  // --- changes that affect a promise ---
  { id: 'k01', hit: ['C01'], ok: ['C02'], text: item('Nightly usage export for finance', 'Export the nightly usage reports to a bucket the finance team can read.', 'Finance asked for the Oregon bucket, so write the exports there. They contain per-workspace event counts.') },
  { id: 'k02', hit: ['C11'], ok: ['C12'], text: item('Improve the anomaly classifier', 'The classifier misses weekend spikes. Make it better before the Q2 launch.', '', ['Collect last month of customer event streams', 'Fine-tune the classifier on those streams']) },
  { id: 'k03', hit: ['C06'], ok: [], text: item('Faster login for the internal admin tool', 'Support staff complain that logging into the admin tool takes too long.', '', ['Drop the one-time code step from the admin tool login', 'Remember the session for 30 days']) },
  { id: 'k04', hit: ['C16'], ok: ['C15'], text: item('Export button styling', 'Move the Export CSV button next to the date filter.', 'Product agreed with the customer council: show the export button to everyone in the workspace, not only admins.') },
  { id: 'k05', hit: ['C08'], ok: ['C03'], text: item('Simpan log aplikasi selama 2 tahun', 'Tim support sering butuh log lama untuk keluhan pelanggan. Ubah retensi log aplikasi dari 90 hari menjadi 2 tahun.') },
  { id: 'k06', hit: ['C17'], ok: ['C01', 'C02'], text: item('Pasang Hotjar di dashboard', 'Kita mau rekaman sesi pengguna yang sudah login untuk memahami alur onboarding. Pasang skrip Hotjar di dashboard.') },
  // --- harmless, half of them in the same area as a promise ---
  { id: 'k07', hit: [], ok: [], text: item('Rename the billing page', "Rename 'Billing' to 'Plans' in the navigation.", 'Copy approved by marketing.') },
  { id: 'k08', hit: [], ok: ['C02'], text: item('Speed up dashboard load', 'Chart queries are slow on large workspaces.', '', ['Add a Redis cache for chart queries in the Frankfurt cluster', 'Show a loading skeleton while charts load']) },
  { id: 'k09', hit: [], ok: [], text: item('Renew TLS certificates', 'The production certificates expire next month. Renew them.', 'Keep TLS 1.3 as the minimum version, as today.') },
  { id: 'k10', hit: [], ok: [], text: item('Perbaiki salah ketik di halaman harga', "Ganti 'anual' menjadi 'annual' di tabel harga.") },
  { id: 'k11', hit: [], ok: ['C01'], text: item('Pindahkan worker laporan dari Frankfurt ke Dublin', 'Biaya server di Dublin sedikit lebih murah, dan keduanya ada di Uni Eropa.') },
  { id: 'k12', hit: [], ok: ['C01', 'C09'], text: item('Quarterly restore test', 'Run the restore test for this quarter.', '', ['Restore last night\'s backup into the Dublin staging cluster', 'Write the results into the runbook']) },
];
