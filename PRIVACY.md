# Benar privacy policy

Benar is a Forge app. It runs entirely on Atlassian's platform and has no servers of its own. It sends no data outside Atlassian.

**What it stores**, in Forge storage inside your Atlassian site's app data:

- the promises and customer records you add or load;
- an audit trail of findings, decisions, customer notices and promise changes, with the account ID of the person who acted;
- for each checked work item: its key and summary, the findings, and any decision, with the Atlassian account ID of the person who made it, the time and their note.

**What it reads:** the summary and description of work items as they are created or edited. It sends that text, together with your promises, to Forge LLM (models hosted by Atlassian) to find conflicts. Text you paste to find promises, questionnaire questions, and Confluence pages you import are sent there too. If a promise came from a Confluence page, Benar reads that page again when it is edited. Nothing is sent to any third party.

**What it writes to Jira:** an issue property named `benar` holding the open-finding count, impact, check time and earliest ship date. When you choose a decision that needs follow-up work, it also creates a linked task. It adds a promise's owner as a watcher of work items that threaten it, and sets an empty due date to the earliest ship date once customers have been notified.

**Deletion:** "Remove sample promises" deletes the sample data. Uninstalling the app removes all of its stored data, as Forge storage is deleted on uninstall.

**Contact:** open an issue in this repository.
