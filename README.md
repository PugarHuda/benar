# Benar

*Benar* is Indonesian for "true".

Engineering ships a change that quietly makes a promise to customers untrue: a DPA clause, a security addendum, a questionnaire answer. Benar checks every Jira work item (summary, description, comments, subtasks) against those promises. When one would break, it quotes the promise and the words that break it, shows the customers, contract value and notice period behind it, and holds the move to Done until someone decides.

Contract tools tell you what you promised, and policy gates enforce internal rules. Benar stops the work item that would break a promise to a customer.

**Try it:** [JUDGES.md](JUDGES.md), about 15 minutes · [the 2-minute video](https://youtu.be/tInt4WV3mSU) · production 4.6.0, Runs on Atlassian, no egress

![The Benar page: share of promises that hold, work items with open findings, customers affected and contract value at risk, then a red box with the money at stake, who renews first and the one work item to open first](docs/overview.png)

The same promises fail a pull request. In [an example repository](https://github.com/PugarHuda/benar-action-demo/pull/1), a Terraform change breaks three of them:

![A GitHub pull request in benar-action-demo with three failed checks, each naming the promise it breaks and how many customers signed it: Security Addendum v2 §2.1 on TLS, DPA v3 §6.1 on Datadog, DPA v3 §4.2 on us-east-1](docs/action-pr.png)

## One promise, end to end

One sentence, *Application logs are stored only in the EU (eu-central-1, eu-west-1)* from DPA v3 §4.2, is held everywhere work about it is planned, built or promised again:

```mermaid
flowchart LR
  P["DPA v3 §4.2<br/>logs stay in the EU<br/>10 customers, $2.43M a year"]
  P --> J["Jira work item<br/>panel quotes both texts"]
  J --> G["Workflow gate<br/>refuses Done until decided"]
  G --> D["Decision<br/>redesign, notify, revise, not affected"]
  P --> T["Try it first<br/>new wording against open work"]
  P --> CI["benar.rego in CI<br/>fails the pull request"]
  P --> A["MCP / Rovo<br/>agent checks its plan"]
  A --> R["Receipt<br/>quoted in the pull request"]
  P --> Q["Questionnaire<br/>answer cites the promise"]
  D --> L["Sealed audit trail<br/>evidence export"]
  R --> L
  P --> W["Monday digest<br/>held work, reviews, weekly rules test"]
```

## What it does

- **Checks automatically.** A trigger queues every created work item, every edited summary or description and every new comment for a check against all active promises. Checks run in the background. Subtask summaries are read as part of the plan, and a new or renamed subtask has its parent checked again. Like comments, they can add a finding, never remove one: only an edit or a decision does that. When an edit makes a finding go away, the audit trail records who edited it and the words that are gone, and a comment on the work item tells the promise owner.
- **Ideas too.** An idea in Jira Product Discovery is a work item to Benar, so it is checked when it is written, before anyone plans the work (tested on 19 December: a 400-day retention idea was flagged against two promises within a minute). The idea view shows no app panel, so its findings appear on the Benar page and in JQL.
- **Plans written by apps and agents count.** Comments by Automation for Jira, other apps or a coding agent that writes as an app account are read like anyone's; only Benar's own comments are left out. When the conflicting words come from one of them, in a comment or in an edit it made, the finding names it (*Written by an app or agent: Automation for Jira*), and so do the audit trail and the MCP answer. Rovo writes as the person using it, so its words count as theirs. Tried on the development site on 20 December: a rule running as Automation for Jira commented *copies the full export, customer records included, to our backup bucket in us-east-1* on a new work item, and Benar held it under DPA v3 §4.2 with *Written by an app or agent: Automation for Jira* and *Confirmed by rule: us-east-1*.
- **Never invents evidence.** The model must quote both the promise and the work item word for word. Code then checks both quotes. If either is not found, the finding is marked "unsure". A possible "at risk" then no longer blocks; a possible "breaks" still waits for a person to confirm or dismiss it.
- **Exposure is computed by code, not AI.** Code looks up which customers signed each source document and adds up their annual contract value and longest notice period. A customer can have its own notice period for a promise, or be exempt from it.
- **Limits that need no AI.** A promise can list its allowed cloud regions, approved vendors, lowest TLS version and longest time in days. Regions count when written as ids (`us-east-2`, `europe-west3`, `westeurope`) or as places (*Ohio*, *Frankfurt*, *Iowa*), for AWS, Google Cloud and Azure: a place is allowed when any cloud's region there is. When a work item goes past one, code confirms the model's finding. For regions, vendors and TLS it also leaves a note if the model said nothing.
- **Four decisions, each recorded with who and when:**
  - *Change the design*: the work item stays blocked until it has been edited and a new check finds no conflict
  - *Notify customers*: creates a linked task with the customer count, notice period and a draft notice (names stay on the admin-only Benar page). Moving that task to Done starts the notice period, and the work item stays blocked until it ends. If the task holds no copy of the notice as sent (an attachment or a comment), Benar asks for one there, and the work item and audit trail say so until it is added. Benar also shows how to roll the change out in steps: customers not bound by the promise at once, each other customer when its own notice period ends, ready for a feature flag per customer. A customer that objects to the notice leaves the rollout until a way forward is agreed; admins record that on the notice task itself, where the replies arrive, and a comment on the work item says so without naming the customer. The rollout can be copied as a feature flag in flagd (OpenFeature) format: on for each group of customers from its date, off for those that objected
  - *Revise the promise*: creates a task; the work item stays blocked until the new wording is saved and no longer conflicts
  - *Not affected*: a reason is required. On unfinished work it is opened again after 90 days, or as soon as more customers sign the promise, and a comment tells whoever decided and the promise owner
- **Suggest a safe version.** Benar proposes exact word changes that keep the promises, says how much of the goal they keep and what they give up, checks the result twice against every promise, and shows both before anyone applies them. When the plan was changed in a comment, it restates the safe plan in the description. When nothing of the goal can survive, it says so rather than offer a version that only looks safe. Formatting stays as it was, and an applied version can be undone from the panel while the text is unchanged.
- **Evidence per promise.** Each promise has an Evidence export: every audit entry about it or about work that touched it, ending with the latest seal. A promise can name the controls it evidences (*SOC 2 CC6.1; ISO 27001 A.5.34*), and the export starts with them. Promises no work has touched for 90 days are marked, so nobody mistakes an untested promise for a kept one.
- **Promise owners.** The owner is added as a watcher when a work item threatens their promise. Anyone who can edit the work item can ask to mark it as not affected or to revise the promise; the owner (or a Jira admin) approves or declines in the panel, and the work stays blocked until then. Only the owner and Jira admins see the Approve and Decline buttons; once approved, the panel names both who asked and who approved. Both steps are in the audit trail.
- **Visible on every work item.** A *Benar* section in the right-hand column shows the status at a glance: *Breaks a promise*, *At risk*, *Design change due*, *Promise revision due*, *Notice not sent*, *Not before 2027-03-17* or *Clear to ship*.
- **Workflow gate.** The `Benar promise gate` validator blocks a transition while a work item has an open finding, an unchecked edit, a design change or promise revision that has not happened yet, an unsent customer notice or a running notice period. The error message says which, and names the promise. It decides from Benar's own storage and the work item's current text, never from the issue property that JQL uses, so editing or deleting that property opens nothing. A Jira admin can switch the gate to *warn only* on the Audit trail tab, to try it on a team first: every transition goes through, the audit trail records each one it would have refused, and the tab counts them for the last 7 days. A single promise can be set to warn only too, for a new promise whose findings are still being tuned. *Ask the gate*, on the Benar page and in each work item's panel, shows what Jira would answer if the work item moved to Done now, and moves nothing. *Prove it* then asks Jira, as you, to really move the top held work item to Done, through a move the gate has run on in the last 14 days, and shows Jira's refusal word for word.
- **Try it before you promise it.** Draft a new promise, or new wording for an old one, and see which open work items would conflict or become safe before you save. Work finished in the last 30 days is read too: if some of it conflicts, the promise may be untrue before anyone signs it. Its limits alone (regions, vendors, TLS) are also run, without AI, on everything finished in the last 90 days that the person can see, and say how many customers signed the promise if that work shipped; *Make a task to look into it* hands one to the promise owner. Benar's own tasks are skipped, and so is a name the work says it is not using (*decided not to use us-east-1*, *instead of Mailchimp*, *moved off eu-west-1*): the rules read only the words, so without that a ticket that kept data in the EU would read as the promise already broken. A promise can carry examples of work that must be held and work that must pass; every preview tries them again.
- **Promises that contradict each other.** Benar compares all promises and shows pairs that cannot both be kept, such as "delete everything within 30 days" and "keep backups for 35 days", with a quote from each. One click makes a task for the promise owner to decide which gives way.
- **Rewording a promise** shows which customers signed the current wording before you save, and the audit trail keeps how many.
- **Benar page** (Apps → Benar): a *Start here* checklist that ticks itself off, work items, promises (from a Confluence page, pasted text or a contract PDF read inside Forge; a long contract is read in three parts at once, up to about 90 pages, and Benar says how much of a longer one it did not read), documents, customers (CSV import, own terms per customer), an audit trail with CSV export and a daily seal, an accuracy benchmark and one-click sample data.
- **Security questionnaires.** Answers customer questions only from promises on record, cites each one, and warns when open work is about to change the answer. An answer the company sends is a promise too: *Record as sent* saves it, binds the customer it went to, and from then on Benar checks work against it. Add the label `security-questionnaire` to a work item with the questions in its description, and Benar answers in a comment (internal in a service project). Tested on 21 December with a request raised through Jira Service Management (Commercial Legal Service Desk): labelled by an agent, it got all three answers with their clauses in under a minute, as an internal comment the customer does not see, so a person reviews it before replying. The work item panel then offers *Send to customer*: one click posts the answers as a reply the customer sees, with their sources, and questions with no promise behind them go out as *We will come back to you*. Tested the same day on the same request: the customer's comment arrived with four questions, three answered from DPA v3 and the Security Addendum.
- **Confluence (optional).** Import promises from a page, get a flag when the wording disappears from it, and show a document's status to readers with the *Benar promise status* macro. Every reader sees how many open work items would make each promise untrue; a reader who can open those work items in Jira also sees them named and linked.
- **Sealed audit trail.** Every day Benar seals the entries added since the last seal: a SHA-256 hash over them and the previous seal, as in a transparency log. *Seal and verify* recomputes the chain, so an entry changed or removed after it was sealed shows. The CSV export ends with the latest seal hash; keep it, and a later export can be checked against it. No blockchain and no server outside Atlassian.
- **Promises end.** A promise can carry the date its contract ends. The day after, it stops holding work, its findings are dropped, and it stays on record under *Ended promises*.
- **Dashboard gadget.** *Benar promises*: how many promises hold and which work items wait for a decision, for the whole site or one space.
- **Weekly digest.** On Mondays every promise owner gets a Jira notification listing the work items that still wait for a decision on their promises, the notice periods that end that week, and their promises that keep being waived.
- **A step in Jira Automation.** *Benar: check promises* reads Benar's last check of a work item, from storage with no AI call, and gives later steps `{{fetchedBenarPromisecheck.status}}`, `.openFindings`, `.promises` and `.checkedAt`. With *Stop the rule* ticked, the rule stops while the work item would make a promise untrue and nobody has decided, and the rule's audit log says which promise: a release or deployment rule can wait on it. Tried on the development site with a manual rule on a held work item: stopped with *Benar: LUMEN-1 would make a promise to customers untrue (DPA v3 §4.2)*, and without the tick logged *Breaks a promise: 1 open, DPA v3 §4.2*.
- **Text that is not a work item.** A second Automation step, *Benar: check text against promises*, checks any text a rule has, such as `{{version.description}}` before a release or a deployment's name, by the rules alone (regions, vendors, TLS versions; no AI call). It gives `{{fetchedBenarTextcheck.status}}`, `.promises` and `.names`, and can stop the rule.
- **Promises in Teamwork Graph.** <a id="teamwork-graph"></a>Benar is a Teamwork Graph connector: once an admin connects it (Atlassian Administration → Connectors → Add connector → *Benar customer promises*), every promise is a document in Teamwork Graph, with its exact words, the Confluence page it was read from, when its owner last confirmed it, and links to the open work items that would make it untrue and to the customer notices opened for it, so Rovo can follow a promise to the work and to who is being told. Rovo Search finds it next to the work it is about, and Rovo Chat answers *"Where do we promise customers their data is stored, and which open work would make that untrue?"* with the clause and the work items, with or without the Benar agent. Benar sends the whole set after each check and every day, and deletes promises that were removed (mirror sync). It sends no contract value and no customer names: those stay with admins in Benar. Data permissions are not replicated, so everyone on the site can read the promises, as on the Confluence trust page. Tried on the development site: 18 promises indexed, the §4.2 promise first in Rovo Search for *Frankfurt Dublin*. On a site where Rovo is off (our production test site, on a Jira Premium trial, shows *Rovo is disabled on this site* under Connectors, which an admin cannot switch on), the connector cannot be added, so Benar sends nothing and works as before.
- **Still true, and a weekly control test.** The owner (or a Jira admin) can confirm on the Promises tab that a promise still says what the company does; the audit trail records it. A promise nobody confirmed for 90 days, or for the interval it sets itself (a security control every 30 days, where data is stored every 180), gets a line in its owner's Monday digest; the Confluence macro shows when its owner last confirmed it. In the same digest, the rules alone (regions, vendors, TLS, no AI and no check budget) look at work finished in the last 7 days, and the owner of a promise some of it breaks gets the count; *Check finished work* on the Promises tab names them, as does the Benar agent or the `check-done-work` MCP tool; it searches as the person asking, so it names only work they can see. Either line is enough to send the digest, through a work item the owner may see.
- **Promises that keep being waived.** When work is marked *Not affected* on 3 of the last 10 work items that touched a promise, the Promises tab flags it: practice may have moved on, and the promise should be revised or held to. *Make a task to revise it* assigns that decision to the promise owner. Every promise also shows how many work items touched it and what was decided: not affected, redesigned, customers notified, promise revised. A cost line puts the work it held (and how much of it in the last 30 days) and the times it was waived next to the customers and annual contract value behind it, for the renewal where its wording can change.
- **Failed checks.** Next to *Checks today*, the Benar page names the work items whose check failed today. Their gate stays closed until a check passes; *Check them again* queues them all.
- **Customers at risk.** The Customers tab shows, for each customer, the open work that would break a promise they signed and the changes they are being told about, for the account manager before a renewal call. *For renewal* sums up one customer in a few sentences, worst first (what is at stake, what they are being told, their notice period), and exports them as CSV: each promise they signed, its standing, the open work that would break it, the changes they are told about, and what was decided on it so far. Work items are listed with the ones that break a promise first, then by contract value. The customer CSV can be a Salesforce contract export or a HubSpot company or deal export as it comes: *Account Name*, *Contract Value* or *Amount*, *Contract End Date* or *Renewal date* are read, while a company's *Annual Revenue*, the account owner's *Owner Expiration Notice* and free-text *Special Terms* are not taken for what the customer pays, their notice period or their terms. The signed documents need a field of their own (such as *Documents*) in the export. A renewal date puts the date and the days left in that summary. When a newer version of a document they signed is in the register, say *DPA v4* next to *DPA v3*, the summary says which sections moving them to it changes, adds and drops. Reading a newer version in (pasted, PDF or Confluence, named *DPA v4*) shows the same comparison before any of its promises is kept, with no extra model call. The summary also says what moving them would do to open work: which held work still breaks the new wording and which would no longer be held for them (by the new wording's limits, or by the check of open work that runs when a promise is added), and which work a section the new version adds would hold. Work neither settles is listed for a fresh check. Promises without a section are paired by topic. A second file is for the customer themselves: each promise they signed and whether a change is coming, without work item keys or contract value, as a draft to read before sending.
- **Pull requests too.** The allowed regions, approved vendors and lowest TLS versions of all promises download as one OPA / Conftest policy (`benar.rego`). Run it in CI on a Terraform plan or Kubernetes manifest, and a change that names a region or vendor a promise does not allow fails with the promise in the message and how many customers signed it (a count only, since the file sits in the repository), ending with a link to the Benar page in Jira, where the promise, its owner and the work it holds are. Region names count as well as codes ("N. Virginia" fails an EU promise, "Frankfurt" passes), and vendors named in a promise are watched along with 50 common ones. Benar needs no server for it: the team's own CI runs the policy. Cloud policy names count too: `ELBSecurityPolicy-TLS-1-0-2015-04` and CloudFront's `TLSv1_2016` fail a TLS 1.2 promise; `ELBSecurityPolicy-TLS13-1-2-2021-06` and `TLSv1.2_2021` pass. The same rule holds Jira work items.
- **AGENTS.md for coding agents.** Every promise and its limits download as an `AGENTS.md` (or a skill) for Claude Code, Cursor, Codex or Rovo Dev. It tells the agent to check its plan with Benar's MCP tool before it writes code, so it learns the promise before the work item is held, not after. The file is a snapshot; the MCP tool `get-agent-instructions` returns the same text for the promises as they are now.
- **JQL.** `benarOpen > 0`, `benarImpact = "major"`, `benarShipAfter > now()`. Before a release: `fixVersion = "2.4" AND benarOpen > 0`.
- **Rovo agent and MCP.** The `Benar` agent and nine actions: *check a planned change*, *would Jira let this work item move to Done*, *get findings for a work item*, *find promises*, *list open decisions*, *answer a security questionnaire*, *look up a check*, *get the agent instructions*, *check finished work against a promise*. The same nine actions are exposed as MCP tools, so coding agents can ask Benar before they build. Every check leaves a receipt in the audit trail: the exact text, who asked, the verdict. A coding agent quotes `Benar check <receipt>` in its pull request, and a reviewer looks it up, including whether the promises changed since and whether the pull request still describes the text that was checked. [`skills/benar/SKILL.md`](skills/benar/SKILL.md) teaches a coding agent when to ask and what to do with the answer.
- **Cost guard.** At most 300 checks per site per day. A check is skipped when neither the work item text nor the promises have changed since the last check. The six sample work items come with Benar's recorded result for exactly their text and the sample promises, so loading the sample spends no AI allowance; *Check again* always asks the model.

### The policy in CI

Commit `benar.rego` next to the Terraform code and add a step after the plan. The step fails when any promise denies the plan, and prints why:

```yaml
- uses: open-policy-agent/setup-opa@v2
- run: |
    terraform show -json plan.out > plan.json
    opa eval --fail-defined -f pretty -d benar.rego -i plan.json 'data.benar.deny[x]'
```

`opa eval --fail-defined` exits 1 on the sample plan that breaks four promises and 0 on the clean one. Download the file again after promises change. Each message names the promise, and its owner when it has one, so the author knows whom to ask.

Or with Conftest, which also reads `.tf` files and Kubernetes YAML directly. `--output github` puts each message on the pull request as an annotation; `--output sarif` feeds GitHub code scanning:

```yaml
- run: conftest test --policy benar.rego --namespace benar --output github plan.json k8s/*.yaml
```

Or with this repository as a GitHub Action (`@v1`, or a commit for a fixed version), which pins Conftest by checksum and annotates the pull request. [`promises.yml`](.github/workflows/promises.yml) runs it on [`examples/conftest`](examples/conftest): the clean file passes and the one that breaks three promises fails.

```yaml
- uses: PugarHuda/benar@v1
  with:
    policy: benar.rego
    files: infra/*.tf k8s/*.yaml
    sarif: true   # optional: also to GitHub code scanning; needs security-events: write
```

In Bitbucket Pipelines, run on Bitbucket on 21 December in a public example repository, [benar-pipelines-demo](https://bitbucket.org/benar-ci/benar-pipelines-demo): `main` with `ok.tf` passed ([run #1](https://bitbucket.org/benar-ci/benar-pipelines-demo/pipelines/results/1)), and [the pull request](https://bitbucket.org/benar-ci/benar-pipelines-demo/pull-requests/1) that adds `breaks.tf` failed ([run #2](https://bitbucket.org/benar-ci/benar-pipelines-demo/pipelines/results/2)), naming DPA v3 §4.2, DPA v3 §6.1 and Security Addendum v2 §2.1.

```yaml
- step:
    name: Customer promises
    image: openpolicyagent/conftest:latest
    script:
      - conftest test --policy benar.rego --namespace benar plan.json k8s/*.yaml
```

![Bitbucket Pipelines run #2: the Customer promises step fails on breaks.tf with three broken promises](docs/bitbucket-pipelines.png)

Terraform resource types count as vendors too: a `datadog_monitor` or `pagerduty_service` in a `.tf` file fails a promise that does not approve Datadog or PagerDuty.

Where the policy is stricter than Jira: it reads configuration, not sentences, so it has no idea of negation. A comment such as `# never us-east-1` or a tag value that names a region still fails, where the same words in a work item ("do not move it to us-east-1") hold nothing. Vendor names are matched with their capitals, in the policy as in Jira, so the word "segment" in a key is not the vendor Segment. Promises set to warn only report under `warn` and do not fail the run.

## Accuracy

148 planned changes with known answers, in six sets. Half affect a promise. Half are harmless, and half of those are in the same area as a promise. The labels were committed before the model first ran on them.

| Set | Method | Precision | Recall | Risky changes caught | Harmless changes held up |
|---|---|---|---|---|---|
| 1. Sample company, 18 promises | Benar | 97% (88% before) | 100% | 30 of 30 | 0 of 30 |
| | Keyword search | 22% | 60% | 18 of 30 | 17 of 30 |
| 2. Real public promises, 12 | Benar | 92% (86% before) | 100% | 12 of 12 | 0 of 12 |
| | Keyword search | 28% | 58% | 7 of 12 | 7 of 12 |
| 3. Plans in comments, subtasks or Indonesian, 12 | Benar | 100% (86% before) | 100% | 6 of 6 | 0 of 6 |
| | Keyword search | 19% | 67% | 4 of 6 | 3 of 6 |
| 4. Written by a separate agent, 20 | Benar | 73–79% (58% before) | 100% | 10 of 10 | 1 of 10 (0 before) |
| | Keyword search | 19% | 91% | 9 of 10 | 8 of 10 |
| 5. Said not to, 8 (20 December) | Benar | 100% (50% before) | 100% | 3 of 3 | 0 of 5 |
| | Keyword search | 18% | 67% | 2 of 3 | 4 of 5 |
| 6. Second blind set, 24 (21 December) | Benar | 93%, twice (72% before) | 100% | 12 of 12 | 1 of 12 |
| | Keyword search | 19% | 85% | 10 of 12 | 9 of 12 |

**21 December: tighter instructions.** The judging instructions now name three stretches to avoid: a data-location promise is touched only when the work names or clearly implies a place outside the allowed ones; a subprocessor promise only when a company not already processing customer data starts to; a promise about what the product loads for users only by code that runs in the user's browser or app. These come from the extra findings the blind review of set 4 rejected, so sets 1 to 4 are not blind to the change: they were written before it, and set 4's review inspired it. Sets 5 and 6 count most. All six sets were run again on 21 December with the new instructions, and the table shows those runs, with the earlier precision in brackets. Sets 4 and 6 were then run a second time, to see how much one run moves: set 6 gave the same 93% with the same one harmless change held, and set 4 fell from 79% to 73%, with one more extra finding on a harmless change (i07) and still 1 of 10 held. Recall was 100% in both reruns. Recall stayed 100% everywhere and precision rose on every set. One thing got worse: on set 4, a harmless change (*email the customer 12h before a support access grant expires so they can extend it*) is now held with a question, whether extending a grant pushes it past the 72 hours the promise allows. That promise is not one the change touches, so it is likely run-to-run variation, but it is counted. Set 6 still holds the Mailjet-in-Paris change with its question.

The paragraphs below describe the earlier runs. Run on 18 December 2026 with Claude Sonnet 5.5 on Forge LLM. Set 1 (`src/bench.js`) had its first complete run on 17 December, with 86% precision and otherwise the same result. This is the first run of set 2 (`src/bench-public.js`). Set 3 (`src/bench-context.js`) was committed before its first run the same day; its one extra promise was data retention on session recording. The judging instructions were not tuned to these cases.

The promises in set 2 are copied word for word from the public policies of 37signals ([archived copy](https://github.com/basecamp/policies), CC BY 4.0). The planned changes are invented and say nothing about what 37signals does.

Precision counts single promises: in sets 1 to 3, in four risky changes Benar also named promises the labels do not list. Sets 1 to 3 were written by the author of Benar, so treat them as a regression test. Set 4 (`src/bench-independent.js`) was written by a separate AI agent that saw only the 18 sample promises, never Benar's code, prompts or other cases, and was committed before its first run on 18 December. Benar caught all ten risky changes and held up none of the harmless ones, but named eight promises the labels do not list, so its precision there is 58%. The labels were not changed after the run. Two more AI agents then judged all 19 findings blind, mixed with 10 control pairs: both confirmed every labelled one, rejected every control and judged three of the eight extra findings real (one is the EU data-location promise for a Zendesk move to a US pod). Against that review, precision on set 4 is 74% ([docs/set4-blind-review.md](docs/set4-blind-review.md)). It is still not a human audit. The Accuracy tab shows this run and lets any Jira admin try 12 random cases live, once an hour per site. The full run is available in a development deployment, because it uses most of the hourly AI allowance (below).

Set 5 (`src/bench-negated.js`) has five changes that name a region, vendor or TLS version they say they are not using (*we will not put a replica in us-east-1*, *remove the Hotjar snippet*) and three that still use one (*don't forget to also replicate it to us-east-1*). It was committed before its first run, on 20 December. Benar held none of the five and caught all three; on the disaster-recovery copy it also named the backup, deletion and subprocessor promises, which is where its 50% precision comes from. Without the model, the rules left a note on two of the five (*We compared SendGrid…*, *The legacy collector asked for TLS 1.0*); a note holds nothing. Writing set 5 found a bug in the rules: they looked back six words, not seven. Since then the last mention of a name decides (*We are not re-enabling TLS 1.0* ends that note), which leaves one: *We compared SendGrid… instead of switching*. Scored with the rules alone, the 124 cases of sets 1 to 5 and the public set give the same notes as before except that one.

Set 6 (`src/bench-blind2.js`) is 24 more changes by a separate AI agent that saw only the 18 promise texts: 12 risky and 12 harmless, 11 of them near misses (an EU replica, secrets masked before logs reach the existing Datadog EU org, a subprocessor added after the 30-day notice). It was committed before its first run, on 21 December, and the labels were not changed after it. Benar caught all 12 risky changes. It held one harmless change: *Replace Mailgun with Mailjet … Mailjet hosts in the EU (Paris)*, marked at risk with the question whether the promise's *Frankfurt and Dublin* allows Paris, a question a person has to answer. The other false alarms are extra promises on two risky changes (a new storage vendor for WAL archives also named against the subprocessor and encryption promises), which is where the 72% comes from.

Two smaller benchmarks run in development ([docs/more-benchmarks.md](docs/more-benchmarks.md)). Questionnaire answers: 60 questions written by two separate AI agents, 36 of 36 answered with exactly the expected promises and 24 of 24 refused, fifteen of them traps on the same topic as a promise. Safe versions: for the 58 risky changes, 48 suggestions were clean after two checks, 9 still conflicted and were shown as such, and 1 got none because nothing of its goal could survive. Each suggestion says how much of the goal it keeps and what it gives up. Two blind AI reviewers found no "gives up" sentence hiding a major loss; they judged the goal dropped in 3 suggestions labelled "partly", and one rewrite still stated a provider is "already listed" (a check in code now flags that kind of wording; over these rewrites it flags that one and nothing else), so a safe version stays a draft that a person applies.

### Hourly AI allowance

Forge gives an app that is not a paid Marketplace app $1 of model use per hour, shared by every site that has it installed. A check costs about one cent. When the hour is used up, new work items stay blocked, the panel says when the allowance starts again, and Benar then checks them by itself. Meanwhile the panel already lists what the rules alone find (a region, vendor or TLS version a promise does not allow), marked as found while the AI check waits. The sample work items do not need it: their checks and their safe versions were recorded with the same model, so the core demo works even in an hour that is used up (*Check again* and *Ask the model* still run live).

## Known limits

- **Not used by a real team yet.** Benar was tested with a fictional company and with one real company's public policies. Every benchmark case, questionnaire question and review was written or done by AI agents, some of them separate from Benar's author; no person outside the project has used it.
- **The hourly AI allowance is shared** by every site and, it seems, by the development and production environments. A busy hour delays new checks; it never lets work through unchecked.
- **Safe versions are drafts.** In the last run, reviewers judged the goal dropped in 3 of 57 suggestions labelled "partly kept". The check for invented facts ("already listed", "has been approved", "legal is fine with", "security signed off", "notice was sent") is a phrase list and misses wording it does not list.
- **Rovo** was tested on a One Atlassian demo site: first with the development version, and on 21 December with the production install, where the agent, the Teamwork Graph connector (18 promises sent) and Rovo Search all worked. Our own production test sites have no Rovo.
- **The pull request policy** was run with OPA 1.23.3 on sample Terraform plans: it named the wrong region, the unapproved vendor, TLS 1.0, `ELBSecurityPolicy-TLS-1-0-2015-04` and `TLSv1_2016`, and passed a clean plan and `TLSv1.2_2021`. Region names (Frankfurt allowed, N. Virginia denied) and a vendor named only in a promise were run the same way. Conftest 0.71.1 (`conftest test --policy benar.rego --namespace benar`) gave the same failures and exit code 1 on the same plans, and on a Kubernetes Deployment in YAML it named the `us-east-1` node selector, the `datadog/agent` image and `TLSv1.1`. On a raw `.tf` file it named `region = "us-east-1"` and the TLS 1.0 listener policy, with `--output github` and `--output sarif` both working. After a rule for resource types was added, it also named the `datadog_monitor` resource, and the clean `.tf` file and plans still passed.
- **The weekly digest's notice-period lines** have not been sent live yet: the digest runs on Mondays, and the first one after this change is 2026-12-21. On the development site, where outgoing email is switched off, a digest run for a chosen Monday produced the expected lines in the log.
- **The GitHub Action** runs on Linux x86_64 runners only. Besides this repository's own example files, it runs in a separate example repository, [benar-action-demo](https://github.com/PugarHuda/benar-action-demo): `main` passes, and [pull request 1](https://github.com/PugarHuda/benar-action-demo/pull/1) fails on three promises, with three code scanning alerts such as *DPA v3 §4.2: region us-east-1 at ["provider","aws",0,"region"] is not allowed (allowed: eu-central-1, eu-west-1)*. It is still the author's own repository, not another team's.
- **Renewal dates** are read as 2027-03-31, 31 Mar 2027, Mar 31, 2027, or 03/31/2027 and 31.03.2027 when one number is over 12. A date such as 03/04/2027, which could be either way round, is refused with the row named. The comparison with a newer document version was run on the development site: a *DPA v4* promise added by hand put "moving them from DPA v3 changes §4.2" in Halden Bank's renewal summary, and a pasted *DPA v4* read in with Find promises was compared with DPA v3 before anything was kept ("changes §4.2; adds §10; drops §6.1, §8.3"). With a v4 §4.2 (EU and UK regions) and a v4 §10 (no training on Customer Data) added, the brief said "Moving them to DPA v4 still breaks LUMEN-10 (§4.2: us-east-1), LUMEN-12 (§4.2), …; adds a promise that LUMEN-14 (§10), LUMEN-4 (§10), PLAT-33513 (§10) would break"; PLAT-33513 is *Fine-tune the anomaly detector on real workspace events*. Renewals within 30 days are added to the Monday digest of the owners of promises the customer signed, only in a digest that goes out anyway.
- **Document versions** are recognised by a name that ends in a version, revision or year (*DPA v4*, *DPA version 4*, *DPA (rev. 4)*, *MSA 2027*). A year is compared only with a year, and an amendment (*DPA Amendment 1*) is not read as a new version.
- **CI cannot look up a receipt by itself.** It would need a Forge web trigger, an endpoint outside Atlassian, which takes an app out of Runs on Atlassian. A reviewer or coding agent looks a receipt up in Jira or with the MCP tool *look up a check*.
- **Customer notices are Jira tasks**, not Jira Service Management requests: that would need service desk permissions that Benar does not ask for.
- **Promises must be written down.** Benar checks work against promises it has on record; an unwritten promise, or one only in an email, is invisible to it.
- **Teamwork Graph needs an admin.** It is off until an admin connects it, and the version that added it (4.0) asked every installation to approve the app again for its three new permissions (read, write and delete objects).
- **No outside agents.** Benar's agent runs in Rovo and its tools are exposed over MCP; it does not use `rovo:agentConnector` to bring in an agent hosted elsewhere.
- **Not on the Marketplace yet.** [`docs/marketplace-listing.md`](docs/marketplace-listing.md) holds the listing text, and the privacy policy and terms are in [`PRIVACY.md`](PRIVACY.md) and [`TERMS.md`](TERMS.md); submitting needs a Marketplace partner account.
- **Scale.** Storage lists every tracked work item for the Benar page, which suits hundreds of open work items, not tens of thousands. Splitting finished and clean work items into a storage prefix of their own would lift that, but it changes how the gate reads its records, so it waits until after judging.
- **CRM by file.** Benar reads a Salesforce or HubSpot export, not the CRM itself: a live connection would send data to a server outside Atlassian, and an app with egress is not eligible for Runs on Atlassian.

## What's next

After judging, in this order: read the diff of a pull request as well as its description, so a change the description leaves out is still checked; split finished work items into a storage prefix of their own (see *Scale*); list on the Marketplace; send customers to Teamwork Graph as objects of their own, linked to the promises they signed; and let *Prove it* read the workflow itself to find the moves the gate is on, instead of the moves Jira has run it on.

## Built with

Forge (UI Kit, issue context and issue panel, dashboard gadget, Confluence macro, a Jira Automation action, a Teamwork Graph connector, triggers, scheduled triggers, async events, KVS, workflow validator, Jira entity properties), Forge LLM (Claude Sonnet 5.5), Rovo agents and actions, `rovo:mcp`. Outside Atlassian, only in the customer's own CI: OPA / Conftest (Rego) and a GitHub Action with SARIF output.

No outside servers and no egress: `forge eligibility` reports the production version as eligible for the Runs on Atlassian program.

## Develop

```
npm install
npm test                       # unit tests for quote checks, exposure, gate, rules, CSV
forge deploy -e development
forge install --site <site>.atlassian.net -p Jira -e development
```

The code running in production for judging is tagged `v4.6-codegeist` (production version 4.6.0).

On this machine, run the Forge CLI through `./fg` (Git Bash) or `fg.cmd` (PowerShell). They run it on a bundled Node 24.

## Licence

MIT
