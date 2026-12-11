# Perse's finding starts a Confluence Automation flow (no code), 2026-12-12

Run on the test site, 2026-12-12 00:08-00:12 IST, by an AI browser assistant working for the builder; checked afterwards through the Confluence API.

## The flow
Built in Space settings → Automation → Create flow, with no code:
- **Trigger:** Page commented.
- **Condition:** `{{comment.body}}` contains `Posted by Perse` (the last line of every comment Perse posts when "Tell page owners" is on).
- **Action:** Add label `label-changed`.

## What happened
1. 00:11:32 IST: a test page was created, titled "Automation test page I wrote (label change)", with one line: "Test page I wrote. Simlandi pens may be kept at room temperature for up to 14 days." (page 6291457).
2. 00:11:39 IST, 7 seconds later: Perse checked the page and posted one comment as the app (author "Perse", comment 6258691): "1 storage number on this page does not match the current FDA label on DailyMed (checked because: page created). 14 days (adalimumab-ryvk): Wrong: waste (out of date: an older label version gave it); the label changed in version 10 (Jul 03, 2024) …". Generic names were on.
3. 00:11:40 IST: the flow ran. Audit log: status **Success**, 3 steps, 0.47 s. "Page commented: Page comment was added with id: 6258691"; the condition passed on Perse's text; "Labels added: label-changed".
4. 00:12:09 IST: the page's labels, read through the API: `["label-changed"]`.

So a team can route Perse's findings with Atlassian's own Automation: a label, a page status, a Jira work item, a message. Perse needs no extra code for it.

## Not done
- The flow's "Create work item in Jira" step needs Automation to be connected to Jira first; that was not done in this run.
