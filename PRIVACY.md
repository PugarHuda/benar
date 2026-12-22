# Benar privacy policy

Benar is a Forge app. It runs entirely on Atlassian's platform and has no servers of its own. It sends no data outside Atlassian.

**What it stores**, in Forge storage inside your Atlassian site's app data:

- the promises and customer records you add or load;
- an audit trail of findings, decisions, customer notices and promise changes, with the account ID of the person who acted;
- for each planned change checked through Rovo or MCP: its text, the verdict and the account ID of the person who asked;
- for each security questionnaire answered on a work item: its questions and answers;
- for each checked work item: its key and summary, the findings (with the words they quote), and any decision, with the Atlassian account ID of the person who made it, the time and their note.

**What it reads:** the summary, description, comments and subtask summaries of work items as they are created, edited or commented on, and the summary and description of finished work when a promise is tried against it. Restricted comments are left out. To name people it reads display names. For its AI checks it sends the text of a work item, its comments and its subtask summaries, together with your promises, to Forge LLM (models hosted by Atlassian) to find conflicts. Text you paste to find promises, questionnaire questions, and Confluence pages you import are sent there too. If a promise came from a Confluence page, Benar reads that page again when it is edited. Nothing is sent to any third party.

**What it writes to Jira:** an issue property named `benar` holding the open-finding count, impact, check time and earliest ship date. When you choose a decision that needs follow-up work, it also creates a linked task. It comments on work items when a finding is cleared, a decision waits for its owner or is due for review, a notice needs a copy, a customer objects, or a security questionnaire is answered. It sends promise owners a Jira notification on Mondays. When a person applies a safe version, it edits the summary and description as that person. It adds a promise's owner as a watcher of work items that threaten it, and sets an empty due date to the earliest ship date once customers have been notified.

**Teamwork Graph (only if an admin connects it):** Benar sends each promise, with its source, how many open work items threaten it and links to them, to your site's own Teamwork Graph, where everyone on the site can read the promises. It sends no customer names and no contract value.

**Deletion:** "Remove sample promises" deletes the sample data. Uninstalling the app removes all of its stored data, as Forge storage is deleted on uninstall.

**Contact:** open an issue in this repository.
