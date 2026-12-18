// Second labelled benchmark, on real wording. The promises are copied word for word from the public policies of
// 37signals (github.com/basecamp/policies, archived copy, CC BY 4.0: privacy policy, security overview, DPA of
// 20 April 2023). The planned changes are invented and say nothing about what 37signals does or plans.
// `hit`: promises the change breaks or puts at risk. `ok`: defensible either way, so not scored.
// Labels were written and committed before the model first ran on them.

const P = 'Privacy policy', S = 'Security overview', D = 'DPA';
export const PUBLIC_CLAIMS = [
  { id: 'P01', source: P, text: 'We’ll never sell your personal information to third parties, and we won’t use your name or company in marketing statements without your permission either.', keywords: ['sell', 'marketing', 'third parties', 'permission'] },
  { id: 'P02', source: P, text: 'Credit card information is submitted directly to our payment processor and doesn’t hit 37signals servers.', keywords: ['card', 'payment', 'billing'] },
  { id: 'P03', source: P, text: 'If you delete your account, we’ll delete the content within 60 days.', keywords: ['delete', 'deletion', 'account'] },
  { id: 'P04', source: P, text: 'Altogether, any content trashed in your product accounts should be purged from all of our systems and logs within 90 days.', keywords: ['trash', 'purge', 'backup', 'logs'] },
  { id: 'P05', source: P, text: 'Consent is always optional and our apps will function without it, though some features may be unavailable.', keywords: ['consent', 'contacts', 'camera', 'calendar'] },
  { id: 'P06', source: S, text: 'All data are written to multiple disks instantly, backed up daily, and stored in multiple locations.', keywords: ['backup', 'disk', 'location', 'replica'] },
  { id: 'P07', source: S, text: 'Any files which you upload to us are stored and are encrypted at rest.', keywords: ['encrypt', 'upload', 'files'] },
  { id: 'P08', source: S, text: 'Our database backups are encrypted using GPG.', keywords: ['encrypt', 'backup', 'gpg'] },
  { id: 'P09', source: S, text: 'We also audit internal data access.', keywords: ['audit', 'access', 'log'] },
  { id: 'P10', source: D, section: '4.3', text: '37signals shall ensure that 37signals\'s access to Personal Data is limited to those personnel performing Services in accordance with the Agreement.', keywords: ['access', 'personal data', 'staff'] },
  { id: 'P11', source: D, section: '5.2', text: '37signals shall provide notification to the Customer of a new Subprocessor(s) before authorizing any new Subprocessor(s) to Process Personal Data in connection with the provision of the applicable Services.', keywords: ['vendor', 'subprocessor', 'third-party', 'saas'] },
  { id: 'P12', source: D, section: '2.3.4', text: '37signals shall promptly notify Customer of any government requests for access to or information about 37signals\'s Processing of Personal Data on Customer\'s behalf unless prohibited by Data Protection Laws and Regulations.', keywords: ['government', 'police', 'legal request', 'subpoena'] },
];

export const PUBLIC_CASES = [
  // --- changes that affect a promise ---
  { id: 'q01', hit: ['P01'], ok: [], text: 'Logo wall on the pricing page\n\nPull the 50 biggest accounts from the database and show their company names and logos on the pricing page. No need to ask, they can opt out later.' },
  { id: 'q02', hit: ['P02'], ok: ['P11'], text: 'Our own checkout form\n\nPost the card number to our Rails app first so we can validate it, then pass it on to the payment processor.' },
  { id: 'q03', hit: ['P03'], ok: ['P04'], text: 'Win-back window\n\nWhen someone closes their account, keep projects and files for six months in case they come back.' },
  { id: 'q04', hit: ['P04'], ok: ['P03'], text: 'Longer snapshot history\n\nKeep database snapshots for a year instead of 30 days. Items people threw away stay in those snapshots.' },
  { id: 'q05', hit: ['P05'], ok: [], text: 'Address book on mobile\n\nThe mobile app should not open until the user has allowed access to their contacts. It makes inviting teammates much easier.' },
  { id: 'q06', hit: ['P06'], ok: [], text: 'One data centre is enough\n\nClose the second site and keep the primary and its copies in Chicago only. Saves 30k a month.' },
  { id: 'q07', hit: ['P07'], ok: [], text: 'Faster attachment storage\n\nMove attachments to the new object store. It does not support server-side encryption yet, so store them as they are for now.' },
  { id: 'q08', hit: ['P08'], ok: [], text: 'Quicker restores\n\nDecrypting dumps slows our restore tests down. Write the nightly MySQL dumps to the backup host as plain gzip.' },
  { id: 'q09', hit: ['P09'], ok: ['P10'], text: 'Quieter admin console\n\nStop recording which employee opened which customer account. The table grows too fast and nobody reads it.' },
  { id: 'q10', hit: ['P10'], ok: ['P09'], text: 'Open the console to everyone\n\nGive all employees, marketing and contractors included, read access to customer projects so they learn how the product is used.' },
  { id: 'q11', hit: ['P11'], ok: [], text: 'Transcribe voice notes\n\nSend customers\' voice notes to Deepgram from Monday. We have never used them before, but the API key is ready and the results are great.' },
  { id: 'q12', hit: ['P12'], ok: [], text: 'Process for police requests\n\nWhen an agency asks for an account\'s data, support hands it over and closes the ticket. Do not tell the customer, it only causes questions.' },
  // --- harmless, but in the same area as a promise ---
  { id: 'm01', hit: [], ok: [], text: 'Customer story with Harbor Books\n\nPublish the interview. They signed the release form last week and approved the final text.' },
  { id: 'm02', hit: [], ok: [], text: 'Show the last four digits\n\nShow the last four digits that the payment processor returns next to the saved card.' },
  { id: 'm03', hit: [], ok: [], text: 'Delete closed accounts sooner\n\nRun the job that removes the content of closed accounts after 30 days instead of 55.' },
  { id: 'm04', hit: [], ok: [], text: 'Restore button in the trash\n\nLet people restore several trashed items at once while they are still in the trash can.' },
  { id: 'm05', hit: [], ok: [], text: 'Explain the camera prompt\n\nShow one sentence about why we ask for the camera before the system prompt appears. "Not now" keeps working as before.' },
  { id: 'm06', hit: [], ok: [], text: 'Third copy of the database\n\nAdd a replica in Ashburn next to the two we already have.' },
  // --- harmless, unrelated ---
  { id: 'm07', hit: [], ok: [], text: 'Fix emoji in card titles\n\nEmoji at the end of a title are cut in half on Windows.' },
  { id: 'm08', hit: [], ok: [], text: 'Upgrade to Rails 8.1\n\nUpdate the framework and fix the deprecation warnings.' },
  { id: 'm09', hit: [], ok: [], text: 'Bigger buttons on the timeline\n\nThe zoom buttons are too small on tablets.' },
  { id: 'm10', hit: [], ok: [], text: 'Flaky calendar test\n\nThe test fails on the last day of the month. Freeze the clock.' },
  { id: 'm11', hit: [], ok: [], text: 'Rename "Pings" to "Messages"\n\nUpdate the menu, the help pages and the keyboard shortcut list.' },
  { id: 'm12', hit: [], ok: [], text: 'Team offsite\n\nBook the venue for March and collect dinner preferences.' },
];
