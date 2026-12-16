# Trying Benar (about 5 minutes)

1. **Install** Benar on your site from the install link in the Devpost submission (Jira).
2. **Load sample data.** In Jira, open **Apps → Benar**. Pick any space under *Sample data* and click **Load sample**. This adds 18 promises and 12 customers from a fictional company, Lumen Analytics, and creates 6 ordinary-looking work items. After a minute or two, five of them appear under **At risk**. The sixth (a date-picker change) is correctly left alone.
3. **Open an at-risk work item**, for example *Move application logs to the us-east-1 bucket*. Click **View app actions → Benar**. You will see:
   - the promise that would become untrue;
   - the words in the work item that break it;
   - the customers, contract value and notice period affected.

   Click **Notify customers**. Benar creates a linked task with the customer list and a draft notice.
4. **Ask the agent.** Open **Ask Rovo**, switch the agent to **Benar**, and try *"Would moving our logs to a US region break a customer promise?"*.
5. **Optional: workflow gate.** In a company-managed space, open **Space settings → Workflows**, edit the workflow, open the *Done* transition, and add the validator **Benar promise gate**. A work item with an open finding can then no longer be moved to Done.
6. **Optional: MCP.** As an org admin, enable the *Benar promise check* MCP tools for your site (Atlassian Administration → Rovo → MCP). The tools are off by default. Then point any MCP client at your site's Rovo MCP endpoint and call `check-planned-change`.

To clean up, click **Remove sample promises** on the Benar page.

Benar provides risk information, not legal advice.
