# Hand Perse's findings to the Perse agent, with no one asking

An Automation rule that turns Perse's comment on a page into a Jira work item with the agent's prepared fix. It ran live in 17 seconds ([the run](../results/automation-agent-step-2026-12-12.md)). You need: Perse installed, "Tell page owners" turned on in **Apps → Perse** (so Perse comments on pages with a wrong number), Rovo on the site, and permission to create Automation rules.

1. **Create the rule.** In Confluence, **Automation → Create rule**. Trigger: **Page commented**.
2. **Only Perse's findings.** Add the condition **{{comment.body}} contains** `not match the current FDA label`. This skips Perse's "Fixed:" replies. (The live run used `Posted by Perse`, which also matches those replies and would make a second work item after a fix.)
3. **Ask the agent.** Add the action **Use agent**, pick **Perse**, click **Connect** once (the step then runs as you), leave "Let this agent take actions" off, and paste these instructions:

   ```
   Perse just posted a comment on the Confluence page {{page.url}} (page id {{page.id}}). Use page-storage-findings on that page, then prepare-storage-fix for that page. Reply in plain text with each number that does not match the FDA label, the label version, and the prepared change. Do not apply anything.
   ```
4. **Make the work item.** Add **Create work item in Jira** in your project, with the description:

   ```
   {{page.url}} {{comment.body}}
   Perse agent: {{agentResponse}}
   ```
5. **Turn it on** and publish a page with a wrong number (for example "Enbrel prefilled syringes may be kept at room temperature for up to 14 days."). Within a minute Perse comments, the rule runs, and the work item holds the agent's prepared change. Nothing on the page changes until a person applies the fix in the byline.

Optional: an **Add label** step (for example `label-changed`) before the agent step, so the pages are easy to find.
