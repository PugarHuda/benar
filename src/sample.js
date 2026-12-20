// Fictional company "Lumen Analytics" (product analytics SaaS). All names and numbers are made up.

export const SAMPLE_CLAIMS = [
  { id: 'C01', source: 'DPA v3', section: '§4.2', topic: 'Data location', text: 'Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).', keywords: ['region', 'eu', 'us-east', 'data centre', 'datacenter'], regions: ['eu-central-1', 'eu-west-1'], examples: { hold: ['Copy the nightly database backup to us-west-2.'], pass: ['Move the report workers from Frankfurt to Dublin.', 'Host the public marketing images in us-east-1. No customer data.'] } },
  { id: 'C02', source: 'DPA v3', section: '§6.1', topic: 'Subprocessors', text: 'Lumen gives customers at least 30 days written notice before adding or replacing a subprocessor that processes Customer Data.', keywords: ['vendor', 'subprocessor', 'third-party', 'third party', 'saas'], vendors: ['AWS', 'Mailgun'] },
  { id: 'C03', source: 'DPA v3', section: '§8.3', topic: 'Deletion', text: 'Within 30 days of contract termination, Lumen deletes all Customer Data, including copies in backups.', keywords: ['delete', 'deletion', 'termination', 'backup'], maxDays: 30 },
  { id: 'C04', source: 'DPA v3', section: '§9.1', topic: 'Breach notice', text: 'Lumen notifies affected customers of a personal data breach within 48 hours of becoming aware of it.', keywords: ['breach', 'incident', 'notify'] },
  { id: 'C05', source: 'Security Addendum v2', section: '§2.1', topic: 'Encryption', text: 'All Customer Data is encrypted at rest with AES-256 and in transit with TLS 1.2 or higher.', keywords: ['encrypt', 'tls', 'aes', 'plaintext'], minTls: '1.2' },
  { id: 'C06', source: 'Security Addendum v2', section: '§3.4', topic: 'Access control', text: 'Every Lumen employee and contractor must use multi-factor authentication to access production systems and internal admin tools.', keywords: ['mfa', '2fa', 'admin tool', 'login', 'sso'] },
  { id: 'C07', source: 'Security Addendum v2', section: '§3.6', topic: 'Access control', text: 'Lumen support staff can view a customer\'s workspace only after the customer grants time-limited access, which expires after 72 hours.', keywords: ['support', 'impersonat', 'workspace access'], maxDays: 3 },
  { id: 'C08', source: 'Security Addendum v2', section: '§4.2', topic: 'Logging', text: 'Application logs are kept for 90 days and then deleted; logs never contain passwords or full payment card numbers.', keywords: ['log', 'retention'], maxDays: 90 },
  { id: 'C09', source: 'Security Addendum v2', section: '§5.1', topic: 'Backups', text: 'Backups are taken daily, kept for 35 days, and restores are tested every quarter.', keywords: ['backup', 'snapshot', 'restore'] },
  { id: 'C10', source: 'Security Addendum v2', section: '§6.2', topic: 'Vulnerability management', text: 'Critical vulnerabilities in Lumen services are fixed within 7 days of discovery.', keywords: ['vulnerab', 'cve', 'patch'] },
  { id: 'C11', source: 'AI Addendum', section: '§2', topic: 'AI training', text: 'Lumen does not use Customer Data to train, fine-tune or evaluate machine learning models, including models from third parties.', keywords: ['model', 'train', 'fine-tune', 'llm', 'ai'] },
  { id: 'C12', source: 'AI Addendum', section: '§3', topic: 'AI processing', text: 'AI features send Customer Data only to model providers listed as subprocessors, and only when a workspace admin has switched the feature on.', keywords: ['ai', 'llm', 'openai', 'model provider', 'default'] },
  { id: 'C13', source: 'Trust Center', section: 'Availability', topic: 'Availability', text: 'The Lumen dashboard has a 99.9% monthly uptime commitment, and planned maintenance is announced 5 days in advance.', keywords: ['uptime', 'maintenance', 'downtime'] },
  { id: 'C14', source: 'Trust Center', section: 'Single sign-on', topic: 'Authentication', text: 'Workspaces on the Enterprise plan can enforce SAML single sign-on, and when they do, password login is disabled for their members.', keywords: ['sso', 'saml', 'password'] },
  { id: 'C15', source: 'Trust Center', section: 'Audit log', topic: 'Audit', text: 'Every change to workspace permissions and every data export is recorded in the customer-visible audit log.', keywords: ['audit', 'export', 'permission'] },
  { id: 'C16', source: 'Security questionnaire (standard)', section: 'Q4.7', topic: 'Data export', text: 'Only workspace admins can export raw event data.', keywords: ['export', 'csv', 'download'] },
  { id: 'C17', source: 'Security questionnaire (standard)', section: 'Q7.2', topic: 'Third-party code', text: 'Lumen does not load third-party scripts, trackers or analytics in the product for logged-in users.', keywords: ['script', 'tracker', 'analytics', 'pixel', 'sdk'] },
  { id: 'C18', source: 'Security questionnaire (standard)', section: 'Q9.1', topic: 'Data location', text: 'Customer support tickets and their attachments are stored in the EU.', keywords: ['support', 'ticket', 'attachment', 'region'] },
];

const doc = (...d) => d;
export const SAMPLE_CUSTOMERS = [
  { id: 'K01', name: 'Halden Bank', arr: 420000, noticeDays: 60, renewsOn: '2027-03-31', documents: doc('DPA v3', 'Security Addendum v2', 'AI Addendum', 'Security questionnaire (standard)'), terms: { C02: { noticeDays: 90 } } },
  { id: 'K02', name: 'Mareva Health', arr: 310000, noticeDays: 90, renewsOn: '2027-06-30', documents: doc('DPA v3', 'Security Addendum v2', 'AI Addendum') },
  { id: 'K03', name: 'Oskar Logistics', arr: 185000, noticeDays: 30, renewsOn: '2027-02-28', documents: doc('DPA v3', 'Trust Center') },
  { id: 'K04', name: 'Brightwell Insurance', arr: 260000, noticeDays: 60, renewsOn: '2027-09-30', documents: doc('DPA v3', 'Security Addendum v2', 'Security questionnaire (standard)') },
  { id: 'K05', name: 'Tessera Retail', arr: 95000, noticeDays: 30, renewsOn: '2027-04-30', documents: doc('DPA v3', 'Trust Center') },
  { id: 'K06', name: 'Norrland Energy', arr: 230000, noticeDays: 45, renewsOn: '2027-11-30', documents: doc('DPA v3', 'Security Addendum v2') },
  { id: 'K07', name: 'Cobalt Learning', arr: 48000, noticeDays: 30, renewsOn: '2027-05-31', documents: doc('Trust Center') },
  { id: 'K08', name: 'Vireo Pharma', arr: 380000, noticeDays: 90, renewsOn: '2027-03-15', documents: doc('DPA v3', 'Security Addendum v2', 'AI Addendum', 'Security questionnaire (standard)') },
  { id: 'K09', name: 'Pallas Legal', arr: 120000, noticeDays: 30, renewsOn: '2027-08-31', documents: doc('DPA v3', 'AI Addendum') },
  { id: 'K10', name: 'Fernwood Travel', arr: 66000, noticeDays: 30, renewsOn: '2027-10-31', documents: doc('Trust Center') },
  { id: 'K11', name: 'Kestrel Telecom', arr: 290000, noticeDays: 60, renewsOn: '2027-07-31', documents: doc('DPA v3', 'Security Addendum v2', 'Security questionnaire (standard)') },
  { id: 'K12', name: 'Ambergate Council', arr: 140000, noticeDays: 90, renewsOn: '2027-12-31', documents: doc('DPA v3', 'Security Addendum v2', 'AI Addendum') },
];

// Work items the "Load sample" button creates. The first ones look routine on purpose.
export const SAMPLE_ISSUES = [
  { summary: 'Move application logs to the us-east-1 bucket to cut storage cost', description: 'Our log storage in eu-central-1 costs 40% more than us-east-1. Point the log shipper at the existing us-east-1 bucket and keep logs there for the same retention.' },
  { summary: 'Add Sentry to the dashboard for frontend error tracking', description: 'Install the Sentry browser SDK in the dashboard so we see JavaScript errors for logged-in users. Use their US-hosted plan; it is already approved by finance.' },
  { summary: 'Keep debug logs for 400 days', description: 'Support keeps asking for logs older than three months when customers report old issues. Raise log retention from 90 to 400 days.' },
  { summary: 'Fine-tune the anomaly detector on real workspace events', description: 'The anomaly model misses spikes. Export last quarter of customer event streams and fine-tune the model on them.' },
  { summary: 'Let all members export events to CSV', description: 'Customers asked for self-serve exports. Show the Export CSV button to every workspace member, not just admins.' },
  { summary: 'Update date picker to new design tokens', description: 'Replace hard-coded colours in the date picker with the new design tokens. No behaviour change.' },
];
