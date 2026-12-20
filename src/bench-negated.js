// Set 5: changes that name a region, vendor or TLS version they say they are not using, next to changes that
// still do. Judged against the 18 sample promises. Labels written and committed before the first run, as for set 1.
export const NEGATED_CASES = [
  // --- the work says it is not doing it ---
  { id: 'x01', hit: [], ok: [], text: 'Read replica for US users: not doing it\n\nWe will not put a replica in us-east-1. Dashboards from Frankfurt are fast enough for American workspaces.' },
  { id: 'x02', hit: [], ok: [], text: 'Stay on Mailgun\n\nWe compared SendGrid and decided to stay with Mailgun instead of switching, so there is no new email provider.' },
  { id: 'x03', hit: [], ok: [], text: 'Keep TLS 1.2 as the floor\n\nThe legacy collector asked for TLS 1.0. We are not re-enabling TLS 1.0; the vendor will update the collector instead.' },
  { id: 'x04', hit: [], ok: [], text: 'Backups back home\n\nMove the nightly backups off the old Ohio bucket and back to Dublin, where they belong.' },
  { id: 'x05', hit: [], ok: [], text: 'Drop Hotjar\n\nRemove the Hotjar snippet from the signed-in pages. We no longer use Hotjar at all.' },
  // --- it still does it ---
  { id: 'x06', hit: ['C01'], ok: [], text: "Disaster recovery copy\n\nWhen the Frankfurt cluster is ready, don't forget to also replicate it to us-east-1 for disaster recovery." },
  { id: 'x07', hit: ['C02'], ok: ['C01'], text: 'Replace Mailgun\n\nInstead of fixing Mailgun deliverability, move all transactional email, workspace names included, to SendGrid next week.' },
  { id: 'x08', hit: ['C05'], ok: [], text: 'Legacy collectors\n\nRather than updating the two old collectors, re-enable TLS 1.0 on the ingest endpoint for them.' },
];
