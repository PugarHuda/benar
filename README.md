# Benar

*Benar* is Indonesian for "true".

Companies make written promises to customers in DPAs, security addendums, trust centres and questionnaires. Then engineering ships a change that quietly makes one of them untrue. Benar reads every new or edited Jira work item and checks it against those promises. When a work item would break one, Benar shows the exact promise, the exact words in the work item, which customers signed it, their contract value and the longest notice period. It then asks someone to decide what happens before the work can be done.

## What it does

- **Checks automatically.** A trigger queues every created work item, and every edited summary or description, for a check against all active promises. Checks run in the background.
- **Never invents evidence.** The model must quote both the promise and the work item word for word. Code then checks both quotes. If either is not found, the finding is downgraded to "unsure" and never blocks anything.
- **Exposure is computed by code, not AI.** Code looks up which customers signed each source document and adds up their annual contract value and longest notice period.
- **Four decisions, each recorded with who and when:**
  - *Change the design*
  - *Notify customers*: creates a linked task with the customer count, notice deadline and a draft notice (names stay on the admin-only Benar page)
  - *Revise the promise*: creates a task and marks the promise as being revised
  - *Not affected*: a reason is required
- **Workflow gate.** The `Benar promise gate` validator blocks a transition while a work item still has an open finding.
- **Benar page** (Apps → Benar): contract value at risk, at-risk work items, the promise register (including "find promises in a document"), customers, and one-click sample data.
- **Rovo agent and MCP.** The `Benar` agent and three actions: *check a planned change*, *get findings for a work item*, *find promises*. The same three actions are exposed as MCP tools, so coding agents can ask Benar before they build.
- **Cost guard.** At most 300 checks per site per day. A check is skipped when neither the work item text nor the promises have changed since the last check.

## Built with

Forge (UI Kit, triggers, async events, KVS, workflow validator, Jira entity properties), Forge LLM (Claude Sonnet 5.5), Rovo agents and actions, `rovo:mcp`.

## Develop

```
npm install
npm test                       # unit tests for quote checks, exposure, parsing
forge deploy -e development
forge install --site <site>.atlassian.net -p Jira -e development
```

On this machine, run the Forge CLI through `./fg` (Git Bash) or `fg.cmd` (PowerShell). They run it on a bundled Node 24.

## Licence

MIT
