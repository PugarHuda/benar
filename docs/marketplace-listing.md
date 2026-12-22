# Marketplace listing (draft)

Submitting it needs a Marketplace partner account; this is the text to paste.

**Name:** Benar

**Tagline (≤ 90 characters):** Hold Jira work that would break a written promise to your customers.

**Summary:** Benar reads the promises in your DPAs, security addenda, trust center and questionnaires, checks every work item against them, and holds a transition when the work would make one untrue, until someone decides: change the design, tell the customers with their notice period, or revise the promise.

**Highlights**

1. *Promises as rules.* The AI reads each work item and must quote both texts; code checks the quotes, and rules confirm regions, vendors, TLS versions and day limits. On 148 planned changes with known answers: all 73 risky ones caught, 2 of the 75 harmless ones held, each with a question for a person.
2. *Who is affected and what it costs.* Each finding names the customers who signed the promise, their contract value and notice period. For a renewal call: a summary worst first, the renewal date, what a newer contract version changes, and a draft for the customer.
3. *Same promises everywhere.* A Rovo agent and nine MCP tools for coding agents, an AGENTS.md, and a policy for OPA or Conftest that fails a pull request (with a GitHub Action).

**Data and security:** Runs on Atlassian (the deploy reports the app eligible): no egress, data in Forge storage, Forge LLM for the AI. Every check is in a sealed audit trail.

**Permissions, and why:** read and write work items (read the text, add a comment and a field), read users (owner names), manage Jira configuration (so the Monday digest can check that a promise owner may see a work item before naming it), read Confluence pages (import promises from a page), app storage, and read, write and delete Teamwork Graph objects (the promises, only once an admin connects it).

**Pricing:** free during the hackathon judging period; paid tiers to be set before listing.

**Privacy policy:** https://github.com/PugarHuda/benar/blob/main/PRIVACY.md

**Terms of use:** https://github.com/PugarHuda/benar/blob/main/TERMS.md

**Support:** https://github.com/PugarHuda/benar/issues

**Logo (144×144):** [`docs/logo-144.png`](logo-144.png). Screenshots: `docs/overview.png`, `docs/action-pr.png` and the Devpost gallery.

**Still needed, by the account owner:** a Marketplace partner account (it means accepting the Atlassian Marketplace Partner Agreement), then *Create new app listing* in the partner portal with the text above, choosing the Forge app 11b59eba-5b6c-41e2-a931-9ca3da5fb665 and its production environment.
