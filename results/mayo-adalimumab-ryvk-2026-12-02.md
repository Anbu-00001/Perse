# Mayo Clinic's adalimumab-ryvk page keeps an old storage number (checked 2026-12-02)

**The page.** Mayo Clinic, "Adalimumab-ryvk (subcutaneous route)", Proper use, Storage: https://www.mayoclinic.org/drugs-supplements/adalimumab-ryvk-subcutaneous-route/proper-use/drg-20565494. It lists the US brand name Simlandi, says "Drug information provided by: Merative, Micromedex®" and "Portions of this document last updated: Dec. 01, 2026". It says the medicine may be stored at room temperature "for up to 14 days", and to throw away unused medicine "after 14 days". Read in a browser on 2026-12-02, twice; SHA-256 of the page text: `dce9a21457badb91986882b25051047535320d44e122ae47d6d0479de7be6053`.

**The label.** Simlandi (adalimumab-ryvk), DailyMed set id `12f609c9-2088-bb05-e063-6394a90a9ecc`:
- version 9 (published 2024-06-14): "...for a period of up to 14 days, with protection from light."
- version 10 (published 2024-07-03): "...for a period of up to 30 days, with protection from light."
- version 28 (published 2026-11-16, current): every room-temperature line says 30 days.

The archived files were read directly from DailyMed (SHA-256 of the v9 zip `a50f91fdd488ff7837ab3b98469f547611d6f274898a5a1b15c9e208d7e8404f`, v10 zip `4e7de807030303cd375136d700546e4b8e538ad21cc588af23db0ce05bfef800`).

**What Perse said** (`node scripts/check-page.js`, live DailyMed, 2026-12-02): "14 days" for adalimumab-ryvk is out of date. It matched label version 9 (Jun 14, 2024); the label changed to 30 days by version 10 (Jul 03, 2024). The page is stricter than the label, so medicine the label allows for 16 more days is thrown away.

**Other adalimumab pages on the same site, same day:** adalimumab-aacf 28 days, adalimumab-afzb 30, adalimumab-fkjp 14 and adalimumab 14 match their labels. Adalimumab-aaty says 30 days where the Yuflyma label says 31. Adalimumab-adaz says 14 days; the Hyrimoz label gives 14 or 21 by strength.

**What happened next (emails, read 2026-12-05).**
- 2026-12-02: we wrote to Merative, which supplies the text. They closed their first case (00470709) the next day without checking the numbers, because only a customer can report a discrepancy, and asked that Mayo Clinic report it.
- 2026-12-03: we sent the same facts through Mayo Clinic's health-information feedback form. Mayo Clinic replied the same day that it had submitted it to Merative.
- 2026-12-04: Merative opened a new case for Mayo Clinic (00471631, "Micromedex Drug Information Discrepancy: Simlandi Storage Duration (14 vs. 30 Days)"), copied to us, and said its escalation team will evaluate whether any revisions are necessary in Micromedex. No outcome yet.
