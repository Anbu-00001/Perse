# A Rovo Studio agent as a page reviewer (2026-12-11, about 03:00 IST)

The custom Studio agent from [the 2026-12-10 run](studio-agent-2026-12-10.md) was renamed "Storage page reviewer (test)" and given new instructions, still as a draft:

> You help the people who write and review Confluence pages and help-centre articles. Before you say anything about a medicine's storage number, call Perse. For a page, use Perse's page findings; for a sentence or draft, use Perse's check text. Quote Perse's state words, label versions and label sentences word for word. You give no medical advice.

Studio saved this wording with no policy message. Tools: Perse's Answer storage question, Page storage findings and Check storage text (not Prepare storage fix).

Asked "Check the storage numbers on this page: <the real-chart page>" ([the chart](real-chart-live-2026-12-11.md), after the Toujeo fix), it made **one call, to Page storage findings (2.43 s, 10 estimated Rovo credits)**, and answered:

- Wrong: 1, Novolin N vial 28 days, with Perse's finding "The label says 42 days (label version 18, Sep 29, 2026)" and the label row.
- Needs a person: 4 (Humalog Mix50/50 vial 28 days, whose number left the label's storage section in version 55; Humulin R U-500 against a U-100 label; one number with no product).
- Right: 8, each with its label sentence and version.
- It listed 13 of Perse's 26 findings and said so: "13 additional findings were not listed in the summary."

Screens (account initials and IDs blurred): [answer](../docs/img/studio-reviewer-answer.png), [debug](../docs/img/studio-reviewer-debug.png). The page was not changed.
