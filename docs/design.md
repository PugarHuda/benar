# Benar: design

The original design, kept with the decisions made since then at the end. The README describes the app as it is.

**One line:** Benar warns, inside the Jira work item, when the work would make something the company promised its customers untrue, and holds the work until someone decides what to do.

## Why
B2B software companies make hundreds of written promises: DPAs, security addenda, trust-centre pages, answers to customer security questionnaires. Engineers change systems every day through Jira tickets and never see those promises. "Move logs to the US region to save cost" quietly breaks "customer data is stored only in the EU" (DPA §4.2), signed by 14 customers. Nobody finds out until an audit, a renewal or a regulator.

Closest Codegeist 2026 entries track promise *dates* (RippleGuard, Kept) or contract *obligations* (Covenant). Benar tracks whether a *statement stays true*.

## Category and bonus
- Apps for Business Teams (security, legal and sales own the promises; engineering triggers the risk).
- Bonus: Best app with Atlassian MCP (coding agents call `check_planned_change` before they write code). Rovo agent included.

## Goals
1. Every new or edited Jira work item is checked automatically (trigger, no click).
2. A finding quotes the exact ticket text and the exact promise; code verifies both quotes exist verbatim, or the finding is marked "unsure".
3. Exposure is computed by code, never by the model: customers who signed the source document, their contract value, longest notice period.
4. A workflow validator blocks Done while a finding is open. Decisions: change the design, notify customers, revise the promise, or not affected (with reason). Each decision records who and when.
5. Claims register page: promises, customers, open findings across work items, sample data in one click.
6. Rovo agent + MCP tools so people and coding agents can ask "does this change break a promise?" before work starts.
7. Published accuracy: a labelled benchmark of changes, Benar vs a keyword baseline.

## Non-goals (for now)
- Parsing PDFs of contracts. Promises are added by hand, pasted text (model extracts candidates, a person approves), or sample data.
- Teamwork Graph, Confluence import, Bitbucket. Later, if time allows.

## Anti-goals
- Crying wolf. A noisy gate gets disabled. Prefer "unsure" over a wrong "breaks".
- The model deciding money or deadlines.

## How
- Forge app, Jira only. UI Kit (native Jira look).
- Storage: Forge KVS. Keys `claim:<id>`, `customer:<id>`, `finding:<issueKey>`, `usage:<yyyy-mm-dd>`.
- Check: one Forge LLM call (claude-sonnet-5-5) with all claims + the change text, JSON out; `src/check.js` verifies quotes and computes exposure (pure, unit-tested).
- Issue property `benar` = `{ open: n }`; validator expression reads it.
- Trigger on created/updated (summary or description changed), `ignoreSelf`, via queue (consumer timeout 600 s).
- Cost guard: daily LLM check limit per site.

## Decided since then
- Confluence was added: import promises from a page, flag wording that disappears, show a document's status with a macro.
- A decision is not proof. *Change the design* and *Revise the promise* keep the gate closed until a later check finds the conflict gone.
- Anyone who can see a work item can comment on it, so comments may add findings but never remove one.
- Suggestions are exact word replacements, applied by code and judged again. The model never writes to Jira.
- Durations only confirm a finding of the model. Numbers of days are too common in ordinary work items to raise one alone.
- The gate reads Benar's storage through a validator function, not the issue property: anyone who can edit a work item can change that property. The property stays for JQL.
- An edit that clears a finding is recorded and the promise owner is told, so rewording a work item until Benar is quiet is visible.
- Notify customers also gives a rollout in steps per customer notice period; questionnaire answers that are sent become promises; checks from Rovo and MCP leave receipts.
- Subtasks are read like comments: they can add a finding, never clear one, and they are not part of the text hash the gate compares. Linked Confluence pages are not read: their readers are not the work item's readers, and a finding quotes its evidence.
- The Monday digest checks each owner's access to every work item it lists; the questionnaire comment names no other work item and gives no count.
- The hourly AI allowance also appears to be shared between the development and production environments: on 2026-12-18 a production random run and a development benchmark in the same hour used it up together. So no benchmark runs in development during judging.
- The sample's six work items carry a recorded result, keyed by their exact text and the exact sample promises. Judges share one hourly AI allowance; this keeps the first five minutes from depending on it. *Check again* bypasses it.
- Contract PDFs are read with pdf.js inside Forge (`unpdf/pdfjs`); only the text goes to the model, as with pasted text.
- Region names (Ohio, Frankfurt) map to AWS region ids in code. Other clouds' place names are not mapped yet.
- Objections, contradiction tasks, a dashboard gadget, a weekly owner digest and questionnaire answers by label were added without new permissions, so installed sites update without consent.
- The audit trail is sealed daily with a hash chain instead of a blockchain: the same evidence that nothing sealed was changed, with no tokens, no outside server and no new permission. Entries of the last five minutes wait for the next seal, so a late write never lands inside a sealed range. Kept in the same storage, the chain alone cannot stop someone who rewrites both entries and seals; the seal hash in an exported CSV, kept elsewhere, can.
- "Not affected" is a judgement at one moment, so it expires: after 90 days, or when more customers sign the promise.
- A renamed subtask has its parent checked again, but, like a comment, it can only add a finding. Clearing one takes an edit of the work item or a decision, both recorded.
- Not built, on purpose: OCR for scanned contract PDFs (an OCR engine is too large for a Forge function, and Forge LLM takes text only, no images; the error says to turn the scan into text first); a translated interface (every label would need a second language kept in step, for no gain in the checks: work items and questions in other languages are already read, see set 3); a pre-filter that skips the model for "unrelated" work (keyword search finds 60% of the risky changes, so it would cost recall, the one number Benar cannot give up); a Bitbucket merge check (a Bitbucket installation has its own storage and cannot read Benar's receipts without an outside server); Compass links (needs Compass); a Statuspage incident link (a new outside host, so every installed site would have to consent again); a public trust page and customer email (data would leave Atlassian). The Confluence macro already shows a document's status to readers.
- Scale, measured on 18 December on the development site with synthetic check results: the Benar page loaded in 1.0 s with 27 checked work items, 2.7 s with 3,027 and 4.1 s with 4,526, about 0.8 ms per checked work item, because the page reads every stored result. A resolver may take 25 s, so the page has room for roughly 25,000 checked work items. Past that, results of finished work items with no findings would move to their own key prefix that the page does not read. Writing thousands of keys at once also hit Forge storage's per-installation rate limit ("Limits for the current installation have been exceeded"). Benar's own writes come one or a few per model call, so they are paced by the model; this limit was only reached by the test itself.
- The Monday digest was tested on 18 December: it arrived by email as "Benar: 2 decisions wait on promises you own".
- Still out of scope: watching vendor web pages (data would leave Atlassian), Teamwork Graph (needs new permissions), scanned PDFs (no OCR).
