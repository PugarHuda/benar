# Benar privacy policy

Benar is a Forge app. It runs entirely on Atlassian's platform and has no servers of its own. It sends no data outside Atlassian.

**What it stores**, in Forge storage inside your Atlassian site's app data:

- the promises and customer records you add or load;
- for each checked work item: its key and summary, the findings, and any decision, with the Atlassian account ID of the person who made it, the time and their note.

**What it reads:** the summary and description of work items as they are created or edited. It sends that text, together with your promises, to Forge LLM (models hosted by Atlassian) to find conflicts. Nothing is sent to any third party.

**What it writes to Jira:** an issue property named `benar` holding the open-finding count. When you choose a decision that needs follow-up work, it also creates a linked task.

**Deletion:** "Remove sample promises" deletes the sample data. Uninstalling the app removes all of its stored data, as Forge storage is deleted on uninstall.

**Contact:** open an issue in this repository.
