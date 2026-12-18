# Benar

*Benar* is Indonesian for "true".

Companies make written promises to customers in DPAs, security addendums, trust centres and questionnaires. Then engineering ships a change that quietly makes one of them untrue. Benar reads every new or edited Jira work item and checks it against those promises. When a work item would break one, Benar shows the exact promise, the exact words in the work item, which customers signed it, their contract value and the longest notice period. It then asks someone to decide what happens before the work can be done.

## What it does

- **Checks automatically.** A trigger queues every created work item, and every edited summary or description, for a check against all active promises. Checks run in the background.
- **Never invents evidence.** The model must quote both the promise and the work item word for word. Code then checks both quotes. If either is not found, the finding is downgraded to "unsure" and never blocks anything.
- **Exposure is computed by code, not AI.** Code looks up which customers signed each source document and adds up their annual contract value and longest notice period. A customer can have its own notice period for a promise, or be exempt from it.
- **Region rule.** A promise can list the cloud regions it allows. When a work item names another region, code confirms the model's finding, or leaves a note if the model said nothing.
- **Four decisions, each recorded with who and when:**
  - *Change the design*
  - *Notify customers*: creates a linked task with the customer count, notice period and a draft notice (names stay on the admin-only Benar page). Moving that task to Done starts the notice period, and the work item stays blocked until it ends
  - *Revise the promise*: creates a task and marks the promise as being revised
  - *Not affected*: a reason is required
- **Promise owners.** The owner is added as a watcher when a work item threatens their promise. Only the owner or a Jira admin can mark it as not affected or have it revised.
- **Visible on every work item.** A *Benar* section in the right-hand column shows the status at a glance: *Breaks a promise*, *At risk*, *Notice not sent*, *Not before 2027-03-17* or *Clear to ship*.
- **Workflow gate.** The `Benar promise gate` validator blocks a transition while a work item has an open finding, an unchecked edit, an unsent customer notice or a running notice period. The error message says which.
- **Try new wording first.** Rewording a promise shows which open work items become safe and which start to conflict, before you save.
- **Benar page** (Apps → Benar): work items, promises, documents, customers (CSV import), an audit trail with CSV export, an accuracy benchmark and one-click sample data.
- **Security questionnaires.** Answers customer questions only from promises on record, cites each one, and warns when open work is about to change the answer.
- **Confluence (optional).** Import promises from a page, get a flag when the wording disappears from it, and show a document's status to readers with the *Benar promise status* macro.
- **JQL.** `benarOpen > 0`, `benarImpact = "major"`, `benarShipAfter > now()`.
- **Rovo agent and MCP.** The `Benar` agent and five actions: *check a planned change*, *get findings for a work item*, *find promises*, *list open decisions*, *answer a security questionnaire*. The same five actions are exposed as MCP tools, so coding agents can ask Benar before they build.
- **Cost guard.** At most 300 checks per site per day. A check is skipped when neither the work item text nor the promises have changed since the last check.

## Accuracy

60 planned changes with known answers, judged against the 18 sample promises. 30 affect a promise. 30 are harmless, half of them in the same area as a promise. The labels are in `src/bench.js` and were committed before the model first ran.

| Method | Precision | Recall | Risky changes caught | Harmless changes held up |
|---|---|---|---|---|
| Benar | 86% | 100% | 30 of 30 | 0 of 30 |
| Keyword search | 22% | 60% | 18 of 30 | 17 of 30 |

Run on 17 December 2026 with Claude Sonnet 5.5 on Forge LLM. This is the first complete run. An earlier run stopped after 22 cases because one model reply was not valid JSON; replies now follow a schema. The judging instructions were not tuned to these cases. Precision counts single promises: in three risky changes Benar also named promises the labels do not list. The cases were written by the author of Benar, so treat this as a regression test, not an independent audit. Any Jira admin can repeat it from the Accuracy tab.

## Built with

Forge (UI Kit, issue context and issue panel, triggers, scheduled triggers, async events, KVS, workflow validator, Jira entity properties), Forge LLM (Claude Sonnet 5.5), Rovo agents and actions, `rovo:mcp`.

## Develop

```
npm install
npm test                       # unit tests for quote checks, exposure, gate, rules, CSV
forge deploy -e development
forge install --site <site>.atlassian.net -p Jira -e development
```

On this machine, run the Forge CLI through `./fg` (Git Bash) or `fg.cmd` (PowerShell). They run it on a bundled Node 24.

## Licence

MIT
