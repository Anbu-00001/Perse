---
name: perse-label-check
description: Check a medicine storage or handling number (days at room temperature, days after opening, temperature limits) against the current FDA label, and say which label version it came from. Use it before repeating any such number, including one you or another AI assistant wrote.
allowed-tools: answer-storage-question check-storage-text page-storage-findings prepare-storage-fix
---

# Perse label check

Perse is a Confluence app. You quote the FDA label; you give no medical advice. In Rovo (as a skill) and through the Atlassian MCP server it offers four tools:

- `answer-storage-question`: give it the question as asked, with the medicine's name (for example "How long can an opened Lantus pen stay out of the fridge?"). It returns the current FDA label's storage sentences for that product, form and condition, word for word with the label version, and a number only where Perse's own check of that line agrees.
- `check-storage-text`: give it the sentence to check, with the product name and the number (for example "Toujeo SoloStar, once opened: 28 days at room temperature"). It returns one paragraph per number. Each paragraph has a verdict, the FDA label sentence the verdict rests on, and, for an out-of-date number, the label versions where it changed.
- `page-storage-findings`: give it a Confluence page id or page link. It returns what Perse found on that page, provided the person asking can open the page.
- `prepare-storage-fix`: give it a Confluence page id when someone asks to fix the numbers on it. It lists each proposed change with the label version and changes nothing. Tell the person that nothing was changed and how to apply each change in the Perse byline. Never edit the page with any other tool. Only the Perse agent in Rovo has one more action, `apply-storage-fix`: it may call it when the person asks to apply the prepared changes, and Rovo asks the person to confirm before it runs. Through the MCP server no tool changes a page.

## How to use the answer

1. When someone asks how long a medicine keeps or how to store it, call `answer-storage-question` instead of answering from memory. Before you give anyone a storage number you already have, call `check-storage-text` with the sentence you plan to give.
2. Repeat Perse's verdict and its label quote **word for word**. Do not round, convert or "improve" the number.
3. Perse gives each number one of these states, and the reason after it: "Right", "Wrong: waste", "Wrong: patient risk", "Wrong", "Which one?", "See the label", "Needs Manual Verification", "Beyond the label (stated)" or "Not a drug number". Use the same words. "Which one?" means the text names a medicine or form that has several labels or limits: ask which one. "See the label" means a label sentence Perse quotes settles it (for example, a single-use vial is thrown away after one use, or the patient leaflet gives the number): give that sentence. If the state is "Needs Manual Verification", say so and do not guess. Point the person to the label or a pharmacist.
4. If the reason is "out of date", give the current label's number and the version and date it changed. Do not give the old one.
5. On a Jira work item, find the Confluence page links in its summary and description and call `page-storage-findings` with each link.
6. Perse covers US FDA labels only. For other countries, say that it does not apply.

Perse never invents a number. Every verdict quotes the label text it relies on.
