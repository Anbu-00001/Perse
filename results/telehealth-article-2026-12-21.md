# A telehealth company's storage article gives a limit the label dropped in 2020 (2026-12-21)

**The article:** ["Ajovy (Fremanezumab) Storage and Expiration: Does It Still Work?"](https://www.doctronic.ai/blog/does-fremanezumab-expire/) on the site of Doctronic, a telehealth company. The page says it was published on June 25, 2026 and updated on July 2, 2026 ([archived copy, 2026-12-21](https://web.archive.org/web/20261221164329/https://www.doctronic.ai/blog/does-fremanezumab-expire/)).

**What it says:** "The medication can be removed from refrigeration and kept at room temperature for up to 24 hours before injection", and the same limit five more times: in the summary, in the storage guide, in a table and in two answers for patients (left out overnight, travelling).

**What the label says:** 7 days at room temperature, up to 86°F, in the carton. It has said so since version 10 (Oct 28, 2020); version 9 (Jun 25, 2020) still said 24 hours. The article is stricter than the label, so it leads to good medicine being thrown away, not to harm.

**What Perse did.** Given the page's text, with the saved copy of the labels and no network, Perse called all six wrong and named the version that changed the number: "Out of date: the page matched label version 9 (Jun 25, 2020); the label changed to 7 days by version 10 (Oct 28, 2020)." The article was written more than five years after that change.

**How we found it.** A web search for the old limit led to the page. We then read the company's other storage articles, found through its public site map: 12 in all, for Trulicity, Emgality, Saxenda, Ozempic, Wegovy, Zepbound and others. This was the only one with a wrong storage number.

**What Perse got wrong, and we fixed.** On those 12 pages and on 4 more (a cooler maker, a hospital, two drug sites) Perse first called these true lines wrong:
- "Compounded tirzepatide ... a much shorter beyond-use date, sometimes 30 to 90 days"
- the 12 to 24 months between making a pen and its printed date
- "should be discarded immediately if frozen", read as leave to freeze
- "Heat exposure above 86°F can permanently reduce ..."
- how long the doses in one pen last ("Six days")
- a cooler that "maintains temperatures ... for up to 45 hours"
- "Allergic reactions have happened ... up to 1 month after this drug was given"

Two of the drug sites' pages, pasted as one unbroken paragraph of about 50,000 letters, also kept the checker busy for minutes; it now takes seconds. All of these are in `test/dose-lines.test.js`.

**Limits.** We went looking for old limits, so this is an example, not a rate. We ran the checker on the saved page on our own machine; nobody at the company uses Perse. We wrote to their support address the same day.
