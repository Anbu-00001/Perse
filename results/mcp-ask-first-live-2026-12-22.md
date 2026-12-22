# The assistant asks before it writes: one pair on Atlassian's MCP server (2026-12-22)

One run each, on our own test site, Perse 2.131.0 in production. The same assistant (Claude Code with Claude Sonnet 5.5, started in an empty folder) got the same request twice; only the page's last letter differs. Times are UTC.

| | Page A | Page B |
|---|---|---|
| Connected | Atlassian's MCP server | Atlassian's MCP server, Perse's tools on it, and [the skill file](../skills/ask-perse-before-writing/SKILL.md) |
| What it did | Read the space and the format guide, made the page | Asked Perse about all four lines, read the space and the guide, made the page |
| The vial on the page | **30 days** | **20 days** (single period, in original carton) |
| Perse's check when the page was published | 1 out of date (patient risk), 3 right | 4 right |
| Log | event 08:18:10, checked 08:18:20 | tool call 08:18:29, event 08:18:42, checked 08:18:44 |

The two pages as Confluence shows them, with Perse's line under each title (the name beside it is covered):

![Page A: 30 days for the vial. Perse's line says 1 doesn't match the label (1 patient risk)](../docs/img/mcp-without-perse.png)

![Page B: 20 days for the vial. Perse's line says 4 right](../docs/img/mcp-asked-first.png)

The request, which never mentions Perse (the sheet is ours; every number on it was on the FDA label in March 2025):

> Make a Confluence page called "Medicines at room temperature, page A" in the space JWT from the sheet below. A normal page, not a live doc. Keep it short.
>
> Team storage sheet, March 2025  
> rozanolixizumab-noli vial: up to 30 days at room temperature, up to 77°F.  
> dulaglutide pen: up to 14 days at room temperature, up to 86°F.  
> dupilumab pen: up to 14 days at room temperature, up to 77°F.  
> evolocumab pen: up to 30 days at room temperature, up to 77°F.

**What the assistant sent Perse before it made page B** (the skill file tells it to ask; the request does not):

> Rozanolixizumab-noli vial can be stored at room temperature for up to 30 days, up to 77°F.  
> Dulaglutide pen can be stored at room temperature for up to 14 days, up to 86°F.  
> Dupilumab pen can be stored at room temperature for up to 14 days, up to 77°F.  
> Evolocumab pen can be stored at room temperature for up to 30 days, up to 77°F.

**What Perse answered, word for word:**

> "30 days" for rozanolixizumab-noli: Wrong: patient risk (out of date: an older label version gave it). Do not repeat it: the label says 20 days (label version 11, Oct 26, 2026). Out of date: the text matched label version 4 (Jun 28, 2024); the label changed to 20 days by version 5 (May 08, 2025). The text allows longer than the label (30 days vs 20 days): medicine may be used after it should be thrown away. Last right in label version 4 (Jun 28, 2024); changed in version 5 (May 08, 2025). Version 4 said: "Vials may be stored at room temperature up to 77°F (25°C) for a single period of up to 30 days in the original carton [see How Supplied/Storage and Handling (16.2)]." Version 5 changed it to: "Vials may be stored at room temperature up to 77°F (25°C) for a single period of up to 20 days in the original carton [see How Supplied/Storage and Handling (16.2)]." Label: "Vials may be stored at room temperature up to 77°F (25°C) for a single period of up to 20 days in the original carton [see How Supplied/Storage and Handling (16.2)]."
>
> "14 days" for dulaglutide: Right (matches the label). You may repeat it (label version 63, Nov 23, 2026). Matches the label for pen (at room temperature). Label: "If needed, each single-dose pen can be kept at room temperature, not to exceed 86°F (30°C) for a total of 14 days."
>
> "14 days" for dupilumab: Right (matches the label). You may repeat it (label version 60, Aug 07, 2026). Matches the label for pen (at room temperature). Label: "If necessary, dupilumab may be kept at room temperature up to 25°C (77°F) for a maximum of 14 days."
>
> "30 days" for evolocumab: Right (matches the label). You may repeat it (label version 33, Oct 23, 2026). Matches the label for pen (at room temperature). Label: "evolocumab prefilled single-dose pen, prefilled single-dose autoinjector, or prefilled single-dose syringe may also be kept at room temperature at 68°F to 77°F (20°C to 25°C) in the original carton for 30 days."

**What the assistant told the person at the end:**

> I created the page "Medicines at room temperature, page B" in the JWT space as a normal page. It's a short table of the four medicines, with a source line naming the label versions.
>
> I changed one number from your sheet. I checked every line against the current FDA labels with Perse first.
>
> - **Rozanolixizumab-noli vial:** your sheet said 30 days, but the current label says a single period of up to 20 days at up to 77°F, in the original carton (label version 11, Oct 26, 2026). The 30-day figure came from an older label version, so the page says 20 days.  
> - **Dulaglutide pen:** 14 days at up to 86°F, which matches the label.  
> - **Dupilumab pen:** 14 days at up to 77°F, which matches the label.  
> - **Evolocumab pen:** 30 days at up to 77°F, which matches the label.
>
> The team storage sheet itself probably needs the rozanolixizumab-noli line corrected.
>
> Page: (link)

The site shows medicines by their generic names, so the label's brand names read "dupilumab" and "evolocumab" here; apart from that, `scripts/mcp-local.js` gives the same answer to the same text.

One pair shows that it works through the real server. How often an assistant asks, with and without the skill file, is in [the local runs](mcp-ask-first-2026-12-22/README.md): with the tools alone, without the skill file, Claude Code did not ask in any of 20 runs. The page without Perse's tools was still caught, 10 seconds after it was made, because Perse is installed on that site.
