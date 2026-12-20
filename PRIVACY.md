# Perse privacy policy

Perse is a Forge app for Confluence Cloud. It runs on Atlassian's Forge platform. Its developer runs no servers of their own. The developer can read Atlassian's Forge logs for Perse, which record page and space ids, the numbers found (such as "14 days"), their verdicts and request status codes; they contain no other page text and no account IDs.

## What Perse stores (in Forge storage, on Atlassian's platform, for your site only)

- For each page it checks: the page's id, title and version, the id of its space, the storage numbers it found, its verdicts, the FDA label versions it relied on, and the quoted text around each number.
- The Confluence account ID of the person behind each action Perse records for its audit page, for example who turned "Tell page owners" on, who marked a number as not a drug number, and who added or removed a product. Perse keeps these so the audit page can say who did what, and when.
- Copies of public FDA label text read from DailyMed.

Perse keeps this data while it is installed on your site.

## What leaves Atlassian

- Perse calls one outside service, DailyMed (dailymed.nlm.nih.gov, run by the US National Library of Medicine). It sends only a label's id and version number. When an administrator adds a product, it also sends the drug name they typed. When someone asks about a medicine Perse does not hold, it sends at most two words of the question to DailyMed's name search: never question words, and it skips a word that reads as a person ("Maria asked", "Maria's", "Can Maria keep", "Mr Patel"). These are word rules, so an unusual phrasing could still let a name through: write questions about a medicine, not about a named patient. A Confluence administrator can turn that lookup off in Apps → Perse. It sends no page text and no account IDs.
- If a site administrator turns on Perse's MCP tools, an outside AI agent that a person connects through the Atlassian MCP server receives Perse's findings, which quote the page, for pages that person can open.

## What Perse writes to your site

Only what a person asks for: a fixed number (as that person, after they confirm), a comment (as that person), a chart or audit page, a sample page, or a Replay test page (as that person, marked "replay"). If an administrator turns on "Tell page owners", Perse posts a comment as the app when it finds a wrong number.

## Contact

Questions and requests: open an issue on this repository, or comment on the Perse project page on Devpost.
