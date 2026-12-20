# Brief: 60 short wiki pages with storage statements

You write test pages. Read ONLY this file and `labels.txt`. Do not open, list or search any other file or folder, and do not use the web. The test is worthless if you see the program it tests.

Write `set-3.jsonl`: 60 lines, each one JSON object, one page per line:

{"id": 1, "title": "...", "html": "<p>...</p>", "expect": [{"words": "up to 21 days", "medicine": "Humira", "answer": "wrong", "why": "the label sentence, or the reason"}]}

**The pages** are what real teams keep in Confluence or a help centre, each in the writer's own everyday style: help-centre articles and FAQs, tables and charts, call-centre scripts, chat and email replies, call notes, SOPs, meeting notes, release notes, app and reminder specs, travel advice, training notes. Vary length (1 to 10 sentences), tone, layout (p, h2, h3, ul, ol, table, strong), units (days, weeks, hours, months, words and figures), spelling slips and shorthand. Do not copy the labels' wording; say it as people say it. Use every medicine in labels.txt at least once, most pages about one or two medicines, a few tables with more.

**The statements.** List every number of days, weeks, hours or months on the page, and every other storage statement you made, in page order, each with the exact words as they stand on the page (a short run of text that includes the number). Answers:
- "wrong": today's label gives another number, temperature or rule for that medicine, form and condition.
- "right": it agrees with the label sentence.
- "a person": the label gives different numbers for different forms or conditions and the page does not say which it means, or the label gives no answer.
- "none": it is not a storage limit at all (delivery, refills, doses, opening hours, warming up before an injection, time already passed, staff deadlines, what an old leaflet said, infusion time, and so on).

Aim for about 100 wrong, 70 right, 15 a person and 45 none across the set. Make the wrong ones the mistakes people really make: an older or rounded number, another brand's number, the vial's number on a pen, unopened mixed up with opened, too warm, "back in the fridge" where the label forbids it. Do not put all the wrong ones in plain sentences; spread them over every kind of page.

**Check each answer** against the label sentence you give as "why" before writing it down. If a medicine has several forms with different numbers, name the form on the page or answer "a person".

When done, check with python that every line parses, ids run 1 to 60, every "words" value stands in the page's text once tags are removed, and every medicine is used. Then reply with only: the counts per answer, and the sha256 of the file.
