---
name: perse-label-check
description: Check a medicine storage or handling number (days at room temperature, days after opening, temperature limits) against the current FDA label, and say which label version it came from. Use it before repeating any such number, including one you or another AI assistant wrote.
---

# Perse label check

Perse is a Confluence app. Through the Atlassian MCP server it exposes two tools:

- `check-storage-text`: give it the sentence to check, with the product name and the number (for example "Toujeo SoloStar, once opened: 28 days at room temperature"). It returns one paragraph per number. Each paragraph has a verdict, the FDA label sentence the verdict rests on, and, for an out-of-date number, the label versions where it changed.
- `page-storage-findings`: give it a Confluence page id. It returns what Perse found on that page, provided the person asking can open the page.

## How to use the answer

1. Before you give anyone a storage number for a medicine, call `check-storage-text` with the sentence you plan to give.
2. Repeat Perse's verdict and its label quote **word for word**. Do not round, convert or "improve" the number.
3. If the verdict is "needs manual verification", say so and do not guess. Point the person to the label or a pharmacist.
4. If the verdict is "out of date", give the current label's number and the version and date it changed. Do not give the old one.
5. Perse covers US FDA labels only. For other countries, say that it does not apply.

Perse never invents a number. Every verdict quotes the label text it relies on.
