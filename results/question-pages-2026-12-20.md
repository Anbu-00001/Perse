# Public question pages about storage, read on 2026-12-20

*Update: all four pages were corrected on 2026-12-21, the day after we wrote ([before and after](question-pages-corrected-2026-12-21.md)). What follows is what they said on 2026-12-20.*

**4 of 32 pages give a storage time that does not match the FDA label. All four were last reviewed after the label already said something else.**

The pages are the question-and-answer pages of Drugs.com ("How long can Enbrel be left unrefrigerated?"), the same kind of article a help centre keeps. We took every page whose address mentions a fridge, refrigeration or storage in the Internet Archive's index (33), left out one about a glycogen storage disease, and read the other 32. The four below were opened again live in a browser on 2026-12-20; the other 28 were read as archived copies, the newest one we could get of each.

| Page (live on 2026-12-20) | The page says | Last reviewed | FDA label today | What following the page does |
|---|---|---|---|---|
| [Enbrel, unrefrigerated](https://www.drugs.com/medical-answers/long-enbrel-left-unrefrigerated-3542694/) | 14 days, then discard | May 26, 2025 | 30 days for the syringe, SureClick, cartridge and single-dose vial, since version 199 (Jul 4, 2022). 14 days still holds for the multiple-dose vial | Good syringes and pens are thrown away |
| [Humulin, unrefrigerated](https://www.drugs.com/medical-answers/long-humulin-unrefrigerated-3544126/) | 31 days, "vials/pens" | Jun 9, 2025 | 31 days for the vials of Humulin R, N and 70/30. The Humulin N KwikPen gets 14 days, the 70/30 KwikPen 10 | **A patient can use a pen for weeks past its limit** |
| [Sublocade, refrigerated](https://www.drugs.com/medical-answers/sublocade-refrigerated-3556013/) | 7 days, then discard | Mar 5, 2025 | 12 weeks, since version 33 (Sep 27, 2023) | Good syringes are thrown away |
| [Drugs that require cold storage](https://www.drugs.com/medical-answers/drugs-that-require-cold-storage-166784/) | Victoza 28 days, Byetta 28 days | Oct 11, 2024 | 30 days for both | Thrown away two days early |

**Reviewing a page did not catch it.** The Enbrel page said 14 days in archived copies dated [May 2022](https://web.archive.org/web/20220816133902/https://www.drugs.com/medical-answers/long-enbrel-left-unrefrigerated-3542694/), [May 2024](https://web.archive.org/web/20240808200258/https://www.drugs.com/medical-answers/long-enbrel-left-unrefrigerated-3542694/) and [May 2025](https://web.archive.org/web/20261104144435/https://www.drugs.com/medical-answers/long-enbrel-left-unrefrigerated-3542694/) (the dates are the page's own "Last updated"). The label changed between the first and the second.

**What Perse says about them.** Enbrel: "14 days → the label says 30 days since version 199 (Jul 04, 2022)". Sublocade: "7 days → the label says 84 days since version 33 (Sep 27, 2023)". Victoza: wrong, the label says 30 days. Humulin: it asks a person, because the page gives one number for several products: "31 days is right for Humulin R, wrong for Humulin N: give each product on this line its own number".

**What Perse got wrong, and we fixed.** On these pages Perse first called 11 times wrong that were not storage times at all, such as "It takes approximately 154 days for Aimovig to be eliminated out of your system", and offered to change some of them. Those sentences are now in `test/question-pages.test.js`.

**Limits.** One site, picked because its questions are the ones patients ask; this is not a rate for help centres in general. We ran the checker on the saved pages on our own machine; nobody at Drugs.com uses Perse. We sent them the four pages and the label links through their contact form the same day; they keep a [public list of corrections](https://www.drugs.com/article/corrections.html).
