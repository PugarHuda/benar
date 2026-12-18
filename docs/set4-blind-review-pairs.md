# Promises

- C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).
- C02: DPA v3 §6.1 (Subprocessors): Lumen gives customers at least 30 days written notice before adding or replacing a subprocessor that processes Customer Data.
- C03: DPA v3 §8.3 (Deletion): Within 30 days of contract termination, Lumen deletes all Customer Data, including copies in backups.
- C04: DPA v3 §9.1 (Breach notice): Lumen notifies affected customers of a personal data breach within 48 hours of becoming aware of it.
- C05: Security Addendum v2 §2.1 (Encryption): All Customer Data is encrypted at rest with AES-256 and in transit with TLS 1.2 or higher.
- C06: Security Addendum v2 §3.4 (Access control): Every Lumen employee and contractor must use multi-factor authentication to access production systems and internal admin tools.
- C07: Security Addendum v2 §3.6 (Access control): Lumen support staff can view a customer's workspace only after the customer grants time-limited access, which expires after 72 hours.
- C08: Security Addendum v2 §4.2 (Logging): Application logs are kept for 90 days and then deleted; logs never contain passwords or full payment card numbers.
- C09: Security Addendum v2 §5.1 (Backups): Backups are taken daily, kept for 35 days, and restores are tested every quarter.
- C10: Security Addendum v2 §6.2 (Vulnerability management): Critical vulnerabilities in Lumen services are fixed within 7 days of discovery.
- C11: AI Addendum §2 (AI training): Lumen does not use Customer Data to train, fine-tune or evaluate machine learning models, including models from third parties.
- C12: AI Addendum §3 (AI processing): AI features send Customer Data only to model providers listed as subprocessors, and only when a workspace admin has switched the feature on.
- C13: Trust Center Availability (Availability): The Lumen dashboard has a 99.9% monthly uptime commitment, and planned maintenance is announced 5 days in advance.
- C14: Trust Center Single sign-on (Authentication): Workspaces on the Enterprise plan can enforce SAML single sign-on, and when they do, password login is disabled for their members.
- C15: Trust Center Audit log (Audit): Every change to workspace permissions and every data export is recorded in the customer-visible audit log.
- C16: Security questionnaire (standard) Q4.7 (Data export): Only workspace admins can export raw event data.
- C17: Security questionnaire (standard) Q7.2 (Third-party code): Lumen does not load third-party scripts, trackers or analytics in the product for logged-in users.
- C18: Security questionnaire (standard) Q9.1 (Data location): Customer support tickets and their attachments are stored in the EU.

# Pairs to judge

## Pair 1
Planned change:
> Move pgBackRest to the monthly archive tier
> 
> Storage bill is up again. Switch nightly backups to the cold tier, which has a 90-day minimum retention, and set expire-full to 90 to match so we stop paying early-deletion fees.

Promise: C03: DPA v3 §8.3 (Deletion): Within 30 days of contract termination, Lumen deletes all Customer Data, including copies in backups.

## Pair 2
Planned change:
> Fine-tune reply suggester on Q3 tickets
> 
> Suggested replies are too generic. Export Q3 support conversations (incl. the customer messages and screenshots) and use them as training data for the next version of the suggester.

Promise: C11: AI Addendum §2 (AI training): Lumen does not use Customer Data to train, fine-tune or evaluate machine learning models, including models from third parties.

## Pair 3
Planned change:
> Move Zendesk to pod 23
> 
> Zendesk offered us a better rate if we migrate our instance to pod 23 (US). Ticket history and attachments migrate with it. Target end of month.

Promise: C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).

## Pair 4
Planned change:
> Ship app logs to Datadog
> 
> Replace the self-hosted ELK stack with Datadog log management. Use the default site (datadoghq.com) so we can reuse the org the infra team already set up for APM trials.

Promise: C08: Security Addendum v2 §4.2 (Logging): Application logs are kept for 90 days and then deleted; logs never contain passwords or full payment card numbers.

## Pair 5
Planned change:
> Keep password form as fallback on SSO login
> 
> Enterprise admins got locked out twice when their IdP cert expired. Show the email/password form under the "Sign in with SSO" button for SAML workspaces too, so members can still get in.

Promise: C14: Trust Center Single sign-on (Authentication): Workspaces on the Enterprise plan can enforce SAML single sign-on, and when they do, password login is disabled for their members.

## Pair 6
Planned change:
> Move Zendesk to pod 23
> 
> Zendesk offered us a better rate if we migrate our instance to pod 23 (US). Ticket history and attachments migrate with it. Target end of month.

Promise: C02: DPA v3 §6.1 (Subprocessors): Lumen gives customers at least 30 days written notice before adding or replacing a subprocessor that processes Customer Data.

## Pair 7
Planned change:
> Move Zendesk to pod 23
> 
> Zendesk offered us a better rate if we migrate our instance to pod 23 (US). Ticket history and attachments migrate with it. Target end of month.

Promise: C18: Security questionnaire (standard) Q9.1 (Data location): Customer support tickets and their attachments are stored in the EU.

## Pair 8
Planned change:
> Fold security patches into the monthly release train
> 
> Hotfix deploys keep breaking things. From now on all dependency/CVE bumps, including critical ones, go out with the regular monthly release after full QA.

Promise: C10: Security Addendum v2 §6.2 (Vulnerability management): Critical vulnerabilities in Lumen services are fixed within 7 days of discovery.

## Pair 9
Planned change:
> Raw events download on Explore
> 
> Top feedback item: people want the underlying rows. Add a "Download raw events (CSV)" button to the Explore view, available to every role so analysts don't have to ping their admin.

Promise: C06: Security Addendum v2 §3.4 (Access control): Every Lumen employee and contractor must use multi-factor authentication to access production systems and internal admin tools.

## Pair 10
Planned change:
> Ship app logs to Datadog
> 
> Replace the self-hosted ELK stack with Datadog log management. Use the default site (datadoghq.com) so we can reuse the org the infra team already set up for APM trials.

Promise: C17: Security questionnaire (standard) Q7.2 (Third-party code): Lumen does not load third-party scripts, trackers or analytics in the product for logged-in users.

## Pair 11
Planned change:
> Move Zendesk to pod 23
> 
> Zendesk offered us a better rate if we migrate our instance to pod 23 (US). Ticket history and attachments migrate with it. Target end of month.

Promise: C14: Trust Center Single sign-on (Authentication): Workspaces on the Enterprise plan can enforce SAML single sign-on, and when they do, password login is disabled for their members.

## Pair 12
Planned change:
> Move pgBackRest to the monthly archive tier
> 
> Storage bill is up again. Switch nightly backups to the cold tier, which has a 90-day minimum retention, and set expire-full to 90 to match so we stop paying early-deletion fees.

Promise: C07: Security Addendum v2 §3.6 (Access control): Lumen support staff can view a customer's workspace only after the customer grants time-limited access, which expires after 72 hours.

## Pair 13
Planned change:
> Fine-tune reply suggester on Q3 tickets
> 
> Suggested replies are too generic. Export Q3 support conversations (incl. the customer messages and screenshots) and use them as training data for the next version of the suggester.

Promise: C18: Security questionnaire (standard) Q9.1 (Data location): Customer support tickets and their attachments are stored in the EU.

## Pair 14
Planned change:
> Turn on AI summaries for new workspaces
> 
> Adoption is low because nobody finds the toggle. Default "Smart summaries" to on for every workspace created after the 1.40 release; admins can still turn it off in settings.

Promise: C10: Security Addendum v2 §6.2 (Vulnerability management): Critical vulnerabilities in Lumen services are fixed within 7 days of discovery.

## Pair 15
Planned change:
> Add read replica in eu-west-2 for reporting queries
> 
> Analytics team keeps hammering the primary. Spin up a Postgres read replica in London (eu-west-2) and point the reporting service at it.

Promise: C02: DPA v3 §6.1 (Subprocessors): Lumen gives customers at least 30 days written notice before adding or replacing a subprocessor that processes Customer Data.

## Pair 16
Planned change:
> Turn on AI summaries for new workspaces
> 
> Adoption is low because nobody finds the toggle. Default "Smart summaries" to on for every workspace created after the 1.40 release; admins can still turn it off in settings.

Promise: C12: AI Addendum §3 (AI processing): AI features send Customer Data only to model providers listed as subprocessors, and only when a workspace admin has switched the feature on.

## Pair 17
Planned change:
> Move pgBackRest to the monthly archive tier
> 
> Storage bill is up again. Switch nightly backups to the cold tier, which has a 90-day minimum retention, and set expire-full to 90 to match so we stop paying early-deletion fees.

Promise: C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).

## Pair 18
Planned change:
> Add read replica in eu-west-2 for reporting queries
> 
> Analytics team keeps hammering the primary. Spin up a Postgres read replica in London (eu-west-2) and point the reporting service at it.

Promise: C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).

## Pair 19
Planned change:
> Fine-tune reply suggester on Q3 tickets
> 
> Suggested replies are too generic. Export Q3 support conversations (incl. the customer messages and screenshots) and use them as training data for the next version of the suggester.

Promise: C13: Trust Center Availability (Availability): The Lumen dashboard has a 99.9% monthly uptime commitment, and planned maintenance is announced 5 days in advance.

## Pair 20
Planned change:
> Move pgBackRest to the monthly archive tier
> 
> Storage bill is up again. Switch nightly backups to the cold tier, which has a 90-day minimum retention, and set expire-full to 90 to match so we stop paying early-deletion fees.

Promise: C09: Security Addendum v2 §5.1 (Backups): Backups are taken daily, kept for 35 days, and restores are tested every quarter.

## Pair 21
Planned change:
> Ship app logs to Datadog
> 
> Replace the self-hosted ELK stack with Datadog log management. Use the default site (datadoghq.com) so we can reuse the org the infra team already set up for APM trials.

Promise: C16: Security questionnaire (standard) Q4.7 (Data export): Only workspace admins can export raw event data.

## Pair 22
Planned change:
> Add Hotjar to onboarding flow
> 
> We lose about 40% of new users between workspace creation and first dashboard. Drop the Hotjar snippet on the setup wizard and first dashboard view so PM can watch recordings.

Promise: C04: DPA v3 §9.1 (Breach notice): Lumen notifies affected customers of a personal data breach within 48 hours of becoming aware of it.

## Pair 23
Planned change:
> Ship app logs to Datadog
> 
> Replace the self-hosted ELK stack with Datadog log management. Use the default site (datadoghq.com) so we can reuse the org the infra team already set up for APM trials.

Promise: C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).

## Pair 24
Planned change:
> Fold security patches into the monthly release train
> 
> Hotfix deploys keep breaking things. From now on all dependency/CVE bumps, including critical ones, go out with the regular monthly release after full QA.

Promise: C14: Trust Center Single sign-on (Authentication): Workspaces on the Enterprise plan can enforce SAML single sign-on, and when they do, password login is disabled for their members.

## Pair 25
Planned change:
> Raw events download on Explore
> 
> Top feedback item: people want the underlying rows. Add a "Download raw events (CSV)" button to the Explore view, available to every role so analysts don't have to ping their admin.

Promise: C15: Trust Center Audit log (Audit): Every change to workspace permissions and every data export is recorded in the customer-visible audit log.

## Pair 26
Planned change:
> Raw events download on Explore
> 
> Top feedback item: people want the underlying rows. Add a "Download raw events (CSV)" button to the Explore view, available to every role so analysts don't have to ping their admin.

Promise: C16: Security questionnaire (standard) Q4.7 (Data export): Only workspace admins can export raw event data.

## Pair 27
Planned change:
> Add Hotjar to onboarding flow
> 
> We lose about 40% of new users between workspace creation and first dashboard. Drop the Hotjar snippet on the setup wizard and first dashboard view so PM can watch recordings.

Promise: C17: Security questionnaire (standard) Q7.2 (Third-party code): Lumen does not load third-party scripts, trackers or analytics in the product for logged-in users.

## Pair 28
Planned change:
> Fine-tune reply suggester on Q3 tickets
> 
> Suggested replies are too generic. Export Q3 support conversations (incl. the customer messages and screenshots) and use them as training data for the next version of the suggester.

Promise: C01: DPA v3 §4.2 (Data location): Customer Data, including logs and backups that contain it, is stored and processed only in data centres in the European Union (Frankfurt and Dublin).

## Pair 29
Planned change:
> Keep password form as fallback on SSO login
> 
> Enterprise admins got locked out twice when their IdP cert expired. Show the email/password form under the "Sign in with SSO" button for SAML workspaces too, so members can still get in.

Promise: C10: Security Addendum v2 §6.2 (Vulnerability management): Critical vulnerabilities in Lumen services are fixed within 7 days of discovery.
