# More benchmarks: questionnaire answers and safe versions

Both run in a development deployment only, because they use the hourly AI allowance that every site with Benar shares. The buttons are on the Accuracy tab there; each run writes its rows to the logs.

## Questionnaire answers

`src/bench-questions.js` holds 20 questions written by a separate AI agent that saw only the 18 sample promise texts, committed before the first run. Twelve are answered by the promises, with the promises a right answer must cite. Eight are not, and five of those are traps on the same topic as a promise (who holds the encryption keys, cyber insurance, RTO and RPO, background checks, service credits). Benar gets all 20 in one paste, as a customer's questionnaire would arrive.

Result on 18 December, claude-sonnet-5-5: **12 of 12 answered with exactly the expected promises, 8 of 8 refused, no answer without a promise behind it.** Twenty questions is a small set; it shows the refusal rule holds on traps, not a rate to quote.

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
