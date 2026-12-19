# More benchmarks: questionnaire answers and safe versions

Both run in a development deployment only, because they use the hourly AI allowance that every site with Benar shares. The buttons are on the Accuracy tab there; each run writes its rows to the logs.

## Questionnaire answers

`src/bench-questions.js` holds 60 questions. The first 20 were written by a separate AI agent that saw only the 18 sample promise texts, committed before the first run. Twelve are answered by the promises, with the promises a right answer must cite. Eight are not, and five of those are traps on the same topic as a promise (who holds the encryption keys, cyber insurance, RTO and RPO, background checks, service credits). Benar gets all 20 in one paste, as a customer's questionnaire would arrive.

Result on 18 December, claude-sonnet-5-5: **12 of 12 answered with exactly the expected promises, 8 of 8 refused, no answer without a promise behind it.**

A second batch, q21 to q60, came from another separate agent that also saw only the promise texts, asked to write in the style of SIG Lite, CAIQ, HECVAT and VSAQ questionnaires: 24 answerable (citing all 18 promises between them, seven needing two) and 16 not, ten of those traps on a promise's topic. It was committed before its first run. Benar gets the 60 questions in three pastes of 20, since one paste holds at most 8,000 characters.

Result on 18 December, 18:02 UTC, all 60: **36 of 36 answered with exactly the expected promises, 24 of 24 refused, no wrong promise, no answer without a promise behind it.** Sixty questions from two writers is still a small set, and both writers were AI agents.

| Question | Expected | Cited | Result |
|---|---|---|---|
| q01: Describe the data residency of customer data. In which countries or regions is it hosted and processed, including backups and logs? | C01 | C01 | right |
| q02: Who manages the encryption keys used to protect customer data at rest? Do you support customer-managed keys (BYOK/HYOK)? | no answer | no answer | refused, right |
| q03: Does the vendor provide advance notice to clients before engaging a new sub-processor or third-party service provider with access to client data? If so, state the notice period. | C02 | C02 | right |
| q04: Is multi-factor authentication enforced for all workforce members, including contractors, when accessing production infrastructure and administrative consoles? | C06 | C06 | right |
| q05: Does your organization maintain cyber liability insurance? Please state the coverage limit per incident. | no answer | no answer | refused, right |
| q06: Upon termination of the agreement, what is your process and timeline for the secure disposal of client data, including data held on backup media? | C03 | C03 | right |
| q07: Do you hold a current SOC 2 Type II report or ISO/IEC 27001 certification? Please provide the most recent attestation date. | no answer | no answer | refused, right |
| q08: Is client data used to train or improve artificial intelligence models, and are any AI-enabled features able to share client data with third-party model providers? Under what conditions? | C11, C12 | C11, C12 | right |
| q09: Describe the cryptographic controls protecting customer data at rest and in transit, including algorithms and minimum protocol versions. | C05 | C05 | right |
| q10: What are your documented Recovery Time Objective (RTO) and Recovery Point Objective (RPO) for a full regional outage? | no answer | no answer | refused, right |
| q11: In the event of a security incident involving personal data, within what timeframe will impacted customers be informed? | C04 | C04 | right |
| q12: Can vendor support personnel access a customer tenant without the customer's explicit authorization? If authorization is required, is that access time-bound? | C07 | C07 | right |
| q13: Do all employees and contractors with access to customer data undergo criminal background checks prior to hire? | no answer | no answer | refused, right |
| q14: What is your remediation SLA for vulnerabilities rated critical severity? | C10 | C10 | right |
| q15: If the monthly availability commitment is not met, what service credits or financial remedies are customers entitled to? | no answer | no answer | refused, right |
| q16: Does the platform support federated identity via SAML 2.0, and can local username/password authentication be disabled when it is enforced? | C14 | C14 | right |
| q17: What is the retention period for application log data, and is sensitive information such as credentials or cardholder data excluded from logs? | C08 | C08 | right |
| q18: How frequently are employees required to complete security and privacy awareness training? | no answer | no answer | refused, right |
| q19: Which user roles are permitted to perform bulk exports of raw data, and are such exports captured in an audit trail available to the customer? | C15, C16 | C16, C15 | right |
| q20: Will you sign a HIPAA Business Associate Agreement (BAA) for customers processing protected health information? | no answer | no answer | refused, right |

**Second batch:**

| Question | Expected | Cited | Result |
|---|---|---|---|
| q21: CEK-03.1: Is customer data encrypted both at rest and in transit? Please specify the cipher used for storage and the minimum TLS version accepted. | C05 | C05 | right |
| q22: Do you hold a current SOC 2 Type II report or ISO/IEC 27001 certificate? If yes, provide the date of the most recent audit. | no answer | no answer | refused, right |
| q23: If we enable the AI functionality, which third parties receive our data, and how much advance notice will we get when one of those third parties is added or swapped out? | C02, C12 | C12, C02 | right |
| q24: Provide your remediation timelines for High and Medium severity (CVSS) vulnerabilities. | no answer | no answer | refused, right |
| q25: Identify the data center locations (city/country) where customer data is hosted and processed. Are logs and backups held in the same locations? | C01 | C01 | right |
| q26: Does the platform support SAML 2.0 SSO? When SSO is enforced, can local password authentication be turned off for our users? Note any plan restrictions. | C14 | C14 | right |
| q27: Within what timeframe will we be notified of a security incident that affects availability of the service but does not involve personal data? | no answer | no answer | refused, right |
| q28: Are AI/ML features opt-in? Will our content be used to train, fine-tune or evaluate any models, whether yours or a third-party provider's? | C11, C12 | C12, C11 | right |
| q29: Does the authenticated web app embed any third-party JavaScript, tracking pixels or analytics SDKs? Y/N | C17 | C17 | right |
| q30: HRS-02: Are background verification checks performed on all new hires and contractors prior to granting system access? | no answer | no answer | refused, right |
| q31: What is your standard backup retention period? On contract exit, how quickly are backup copies containing our data purged? | C03, C09 | C09, C03 | right |
| q32: What service credits or other financial remedies apply if monthly availability falls below the committed SLA? | no answer | no answer | refused, right |
| q33: In the event of a personal data breach affecting our data, within how many hours of discovery will you notify us? | C04 | C04 | right |
| q34: Can vendor support personnel view our tenant without our explicit authorization? If we grant access, does it expire automatically? | C07 | C07 | right |
| q35: Does the solution support customer-managed encryption keys (BYOK/HYOK)? How often are encryption keys rotated? | no answer | no answer | refused, right |
| q36: Do application logs ever capture user credentials or full PANs? | C08 | C08 | right |
| q37: Describe the controls on vendor staff access to our environment: (a) authentication requirements for production systems and internal admin tooling; (b) whether support needs our approval to view our workspace, and for how long that approval lasts. | C06, C07 | C06, C07 | right |
| q38: Has an independent third party performed a penetration test of the application in the last 12 months? Y/N. If yes, attach the executive summary. | no answer | no answer | refused, right |
| q39: Raw data export: (1) which roles are permitted to export raw event data? (2) are export events captured in an audit trail we can access? | C15, C16 | C16, C15 | right |
| q40: What is the documented RTO for the production service after a major outage? | no answer | no answer | refused, right |
| q41: What is your SLA for remediating critical-severity vulnerabilities in your services? | C10 | C10 | right |
| q42: Where are support tickets, and any files we attach to them, stored? | C18 | C18 | right |
| q43: Can our admins configure the duration of support access grants, e.g. shorten them to 24 hours? | no answer | no answer | refused, right |
| q44: What monthly uptime percentage do you commit to for the dashboard? | C13 | C13 | right |
| q45: Does your organization carry cyber liability insurance? Specify coverage limits. | no answer | no answer | refused, right |
| q46: Log management: how long are application logs retained, and in which region are logs that contain customer data stored? | C01, C08 | C08, C01 | right |
| q47: Is SAML SSO available on plans below Enterprise (e.g. Team or Business tiers)? | no answer | no answer | refused, right |
| q48: BCR: Indicate backup frequency, retention period, and how often restoration from backup is tested. | C09 | C09 | right |
| q49: Is security and privacy awareness training mandatory for all workforce members at least annually? | no answer | no answer | refused, right |
| q50: Is MFA enforced for contractors, not only employees, when accessing production or internal admin consoles? | C06 | C06 | right |
| q51: How long are entries in the customer-facing audit log retained, and can they be streamed to our SIEM? | no answer | no answer | refused, right |
| q52: Is planned maintenance communicated in advance? If so, how many days' notice is given? | C13 | C13 | right |
| q53: What notice period applies before you add or replace a sub-processor handling our data? | C02 | C02 | right |
| q54: Can we require MFA for our own end users who sign in with username and password? | no answer | no answer | refused, right |
| q55: AI-01: Is customer data used to train or improve machine learning models (including third-party foundation models)? Y/N | C11 | C11 | right |
| q56: Name the individual accountable for information security (e.g. CISO) and their reporting line. | no answer | no answer | refused, right |
| q57: Please list every geographic region where our data will be stored, including backups and any support cases or attachments we submit. | C01, C18 | C01, C18 | right |
| q58: Do customers have a contractual right to object to a new sub-processor and, if the objection is not resolved, to terminate without penalty? | no answer | no answer | refused, right |
| q59: Upon termination, within what period is customer data deleted, and does deletion include backup copies? | C03 | C03 | right |
| q60: Are changes to user roles and permissions within our workspace recorded in an audit log that our admins can view? | C15 | C15 | right |

## Safe versions

"Suggest a safe version" asks the model for word replacements, applies them to the title and description, and checks the result twice against every promise. The benchmark does the same on plain text for all 58 risky changes of sets 1 to 4. As in Jira, it may edit only the title and description; comments and context stay as written and are checked again with the new text.

### First run, and what it found

The first run (18 December, 15:00 UTC) gave 48 clean suggestions out of 58. Two AI agents then compared each original with its rewrite, without seeing Benar, the promises or each other's answers. They found suggestions that changed the record rather than the plan: one kept "benchmarks show 12% better throughput" for a plan that no longer had the speed-up, one stated a model provider was "already listed as a subprocessor". Two more rewrote a comment reporting what someone had agreed; that was the benchmark's fault, since Jira lets Benar edit only the title and description. The prompt now says to change the plan, not the record, and to write anything not yet true as a condition. The benchmark now edits only what Jira lets it edit.

### Second run, with that fix (18 December, 16:00 to 17:00 UTC)

| Set | Risky changes | Clean after two checks | Still conflicting (shown as such) | No suggestion |
|---|---|---|---|---|
| 1 | 30 | 28 | 1 | 1 |
| 2 | 12 | 9 | 3 | 0 |
| 3 | 6 | 1 | 0 | 5 |
| 4 | 10 | 10 | 0 | 0 |
| All | 58 | 48 | 4 | 6 |

In set 3 the conflicting plan sits in a comment or subtask, which Benar does not rewrite, so in five of six cases it offers nothing rather than a version that only looks safe. A suggestion that still conflicts is shown with the promises it still touches, so nobody applies it by mistake.

Two agents again judged every rewrite blind, seeing only the original and the rewrite, not the promises:

- Of the 48 clean suggestions, both judged 37 to keep the original goal (fully or in part) without stating anything new. 17 of them keep it fully in both opinions.
- Both judged 4 to drop the goal, where the goal itself is what breaks the promise (for example, scratch volumes without encryption to gain throughput). The prompt asks for no suggestion in that case; the model still offered one. A person sees the rewrite before anything is applied.
- Both flagged 5 rewrites for stating something new. In four, the "new" fact comes from the promises, which the reviewers did not see (the Frankfurt and Dublin data centres, 35-day backup retention). One is a real fault: it still says a model provider is "already listed as a subprocessor".

So the safe version is a draft for a person, not an automatic fix, which is how Benar presents it: nothing is written to Jira until someone applies it.

### Third run: what a safe version keeps and gives up (19 December, 00:00 to 02:00 UTC)

A safe version now also says how much of the original goal it keeps ("fully" or "partly") and, in one sentence, what it gives up. The model reads comments and subtasks too, so a plan changed in a comment can be restated in the description; comments are still never rewritten, and once the description changes earlier comments stop counting as the plan, as in Jira.

A first wording ("if it would give up the goal itself, return no edits") made the model refuse too often, including the example in the judges' guide, a log move to us-east-1, where cheaper storage inside the EU keeps part of the goal. It now prefers a version that keeps part of the goal and refuses only when none of it can survive. The runs with the first wording are not counted; the table is the final wording.

| Set | Risky changes | Clean after two checks | Still conflicting (shown as such) | No suggestion |
|---|---|---|---|---|
| 1 | 30 | 25 | 4 | 1 |
| 2 | 12 | 9 | 3 | 0 |
| 3 | 6 | 4 | 2 | 0 |
| 4 | 10 | 10 | 0 | 0 |
| All | 58 | 48 | 9 | 1 |

Set 3 improves most: four clean versions where the second run had one, and no case left without a suggestion where it had five. The one refusal (b10) is a plan to drop disk encryption for throughput. The model labelled 55 of 57 suggestions "partly" and 2 "fully": it is conservative about what is kept.

Two AI agents again judged all 57 suggestions blind (the original, the rewrite and the two claims, not the promises), working separately:

- Both found **no "gives up" sentence that hides a major loss**.
- Both judged the goal dropped in the same 3 cases, all labelled "partly": k05 (keep logs two years, rewritten to keep them 90 days), b02 (a Virginia replica for US latency, moved to Dublin) and q08 (plain dumps for faster restores, kept encrypted). Each one's "gives up" sentence says so plainly, but by the rule these should have had no suggestion.
- They flagged 4 rewrites for stating something new. Three come from the promises, which the reviewers did not see (35-day backup retention, data staying in the EU, the 72-hour support-access limit). One is the same real fault as before: b22 still says a model provider is "already listed as a subprocessor (with 30 days' notice given)".

Since the prompt alone did not stop b22, a check in code now looks for anything the new wording states as done ("already listed", "has been approved", ...) that neither the work item nor a promise says, leaving conditions such as "once it has been approved" alone. Run over these 57 rewrites, it flags b22 and nothing else; in Jira the suggestion then shows a warning and its Apply button is no longer the primary one. It is a phrase list, so it misses wording like "our approved vendor".

So a person still reads the suggestion before applying it, and now sees what it costs. The pairs and both reviews are in `docs/reviews/safe-v3-*.json`.
