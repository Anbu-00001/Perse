# Perse answers its own comment after a fix (live, 2026-12-12)

Production version 2.84.0, a site with "Tell page owners" on. Run by a browser agent at 09:40-09:43 IST; times from the machine clock.

1. **Create the sample** (09:40:40). Within about a minute the sample page "Acme standard response SR-014: Enbrel at room temperature" had Perse's comment, posted as the app: "1 storage number on this page does not match the current FDA label on DailyMed (checked because: sample page). 14 days (etanercept): Wrong: waste ...; the label changed in version 199 (Jul 04, 2022) ...". The byline read "Perse: 1 doesn't match the label (1 waste)".
2. **Fix** (09:42:04): byline → **Use the label's 30 days** → **Change it**. The page then read "30 days".
3. **Reply** (by 09:42:10, no reload): under Perse's comment, nested as a reply, posted as the app:
   > Fixed: 14 days (etanercept) is now 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed. The page history names the change. Posted by Perse because this site turned on “Tell page owners”.

   One reply, no duplicate. After a reload the byline read "Perse: 1 right".

Before 2.84.0 the comment stayed alone after the fix, still saying the number was wrong (judge-path check, 2026-12-12 09:27 IST).

How it works: when Perse posts an owner comment it keeps the comment's id for each number it names (`comment:<pageId>`). When a person applies Perse's fix to one of those numbers, Perse posts a reply with `parentCommentId` set to that id, only while "Tell page owners" is on. A failed reply never undoes the fix. Tests: `test/fix.test.js` ("after a fix, Perse answers under its own comment ..."); mutants FXR1-5.

Generic names were on for this site, so the reply says "etanercept".

## 2.85.0, same day (09:57-09:59 IST)

- **Sample message:** "... Start with Acme standard response SR-014 and click Perse under its title." The link text no longer names the medicine.
- **Card after a fix, no reload:** "Change it" at 09:57:58; about 6 s later the open card read "Perse: 1 right. ... 1 number matches the label. Numbers changed to the label's ...: 2026-12-12: etanercept 14 days → 30 days, label version 219". Perse's reply under its comment appeared at the same moment. The byline title in the page header (drawn by Confluence when the page loads) still said "1 doesn't match the label" until the page was reloaded; it then read "Perse: 1 right".
- **Check labels for changes now:** first click "Label check queued. Refresh in a minute."; a second click 4 s later "A label check was asked for in the last 10 minutes. Refresh in a minute to see it."
- **Label changes tab:** "Pages checked again after a label change ... None yet." (read about a minute after the watch was queued; no run since the list started on 2026-12-12 has reopened a page).
