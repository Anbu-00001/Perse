# A Jira Service Management knowledge-base article (2026-12-03, dev 5.54.0)

On the development site (an Atlassian demo site), the Confluence space "Tally KB" is the external knowledge base of the service project "Tally Customer Service": its articles are what that project's customers read in the help center. One fictional article was published there:

> **Acme patient support KB: can Simlandi stay out of the fridge?**
> Fictional sample for Perse; not medical advice. Acme Patient Support is made up. Always use the current FDA label.
> Question: a patient who is travelling asks whether Simlandi can be kept out of the refrigerator.
> Answer: Simlandi (adalimumab-ryvk) prefilled syringes may be stored at room temperature up to 77°F (25°C) for up to 14 days, protected from light. Throw away any Simlandi kept at room temperature for more than 14 days.

The 14 days is the number a real public drug page still gave on 2026-12-02 (see the README's real catches); the article itself is made up.

About a minute after publishing, the Perse byline read "Perse: 2 don't match the label (2 waste)". Both "14 days" (the storage line and the throw-away line):

> **Wrong: waste.** 14 days → the label says 30 days since version 10 (Jul 03, 2024).
> Why: out of date: the page matched label version 9 (Jun 14, 2024); the label changed to 30 days by version 10 (Jul 03, 2024). The page is stricter than the label (14 days vs 30 days): good medicine is thrown away. When written: Written 2026-12-03 (page version 1), after the label had already changed on 2024-07-03: it was out of date the day it was written.
> Label version 9: "If needed, for example when traveling, SIMLANDI may be stored at room temperature up to a maximum of 77°F (25°C) for a period of up to 14 days, with protection from light." Label version 10: "... for a period of up to 30 days, with protection from light."

Perse also posted one page comment for the owner (the site has "Tell page owners" on), as designed.

The same article, as customers see it in the help center: /servicedesk/customer/article/4030489 (title, the three paragraphs, "Did this article help?"). Perse shows only inside Confluence, to the people who write the article, not to customers. The help-center search did not find Tally KB articles at all (an existing article's topic found nothing either), so the article was reached by its address.

Set-up: the signed-in admin gave its own account the "Collaborator" role in Tally KB to publish; nothing else changed. Screenshots: docs/img/jsm-kb.png, docs/img/jsm-portal.png.
