# Trying Benar (about 5 minutes)

1. **Install** Benar on your Jira site from this link (you need to be a site admin):
   https://developer.atlassian.com/console/install/11b59eba-5b6c-41e2-a931-9ca3da5fb665?signature=AYABeJYj3KuAFONve1VBwCmh53kAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4YScHWunevFvjD4SqKlfwQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDBtV9472RSuYuXFg6gIBEIA7XcPQruhFl7%2BRCGzCYKsqBRxrjxghQM8EROaLpNinyqY8rgNICKvqhycgrUO2CYGOQoSlnV5xuUaczzwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFBQUej7v3bAgpWhqpVzM53AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMnDSP6G6gwB8oYiFNAgEQgDvybb2cLOvvzYa3o0LHrpFf%2FXclkeKjemEkXGKFnJa5KKr7jVyShbOnbGaniF58%2BX%2BlpUHi2%2B2pvIy47QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV1j8%2BwKQ6BWy4lSy5rUDcwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzjSKP%2BgwiyL7xYCkgCARCAO7e2kGecYBTi1V%2FgCxf0I%2B%2Br5X%2BWnYscovUWIJjjr%2FU5NgDlieKNWmcmstq4nJXp0psYBZf8vadaBH0wAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMICMTGpJGQeCNLs0Mt7amv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4z7sCdw%2BJMOPE0oB6XW6ZDLXjVYjqOE4w1%2Fz9fWkpvjM%2Ftr2nXIqVxGKE6uOPaD0K760z3Cw5uinSHulqRxDQvFg%3D&product=jira
2. **Load sample data.** In Jira, open **Apps → Benar**. Pick any space under *Sample data* and click **Load sample**. This adds 18 promises and 12 customers from a fictional company, Lumen Analytics, and creates 6 ordinary-looking work items. Within about a minute, five of them appear under **Work items**. The sixth (a date-picker change) is correctly left alone.
3. **Open an at-risk work item**, for example *Move application logs to the us-east-1 bucket*. In the right-hand column, open the **Benar** section (it is marked *Breaks a promise*). You will see:
   - the promise that would become untrue;
   - the words in the work item that break it;
   - the customers, contract value and notice period affected.

   Click **Suggest a safe version**. Benar proposes exact word changes, checks them, and shows that the new version breaks no promise. Select **Dismiss** for now to see the other route.

   Click **Notify customers**. Benar creates a linked task with the notice period and a draft notice (customer names stay on the admin-only Benar page). Move that task to Done: the panel now shows the earliest ship date.
4. **Ask the agent.** Open **Ask Rovo**, switch the agent to **Benar**, and try *"Would moving our logs to a US region break a customer promise?"*.
5. **Answer a security questionnaire.** On the Benar page, open **Questionnaire** and paste *"Where is customer data stored? Are you SOC 2 certified?"*. The first answer cites its source and warns about the open work items that are about to change it. The second has no promise on record, so Benar does not answer it. Then open **Documents** and click **Find contradictions**: two of the sample promises cannot both be kept.
6. **Optional: workflow gate.** In a company-managed space, open **Space settings → Workflows**, edit the workflow, open the *Done* transition, and add the validator **Benar promise gate**. A work item with an open finding, or a notice period still running, can then no longer be moved to Done. *Change the design* does not open the gate by itself either: the work item has to be edited, or the safe version applied, and pass a new check.
7. **Optional: MCP.** The tools are off by default. In Atlassian Administration, open **Apps → Sites → your site → Connected apps → Benar → View app details** and select **Enable tools**. Then add this remote MCP server to any MCP client and sign in:

   `https://mcp.atlassian.com/forge/11b59eba-5b6c-41e2-a931-9ca3da5fb665`

   Ask it to call `check-planned-change` with *"Move application logs to the us-east-1 bucket"*. For coding agents there is a ready-made skill: [`skills/benar/SKILL.md`](https://github.com/PugarHuda/benar/blob/main/skills/benar/SKILL.md). If a tool answers "User consent required", do step 4 once and try again: Atlassian has confirmed a bug where apps that use both Jira and Confluence need to be used once in Rovo chat first.

If Benar says it has used up its AI allowance for this hour: Forge gives free apps $1 of model use per hour, shared by all sites. It starts again at the full hour, and waiting work items are then checked by themselves. The **Accuracy** tab shows the recorded benchmark and can try 10 random cases live.

To clean up, click **Remove sample promises** on the Benar page.

Benar provides risk information, not legal advice.
