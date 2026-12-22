---
name: ask-perse-before-writing
description: Use before you write, copy, translate or send any medicine storage time or temperature, into a Confluence page, a live doc, a Jira work item, an email draft, code or an answer. Checks every such number against the current FDA label with Perse first, so an old number is never written.
---

# Ask Perse before you write a storage number

A storage sheet can be out of date on one line and right on the rest. You cannot see which. Perse can: it compares each number with the FDA label and its dated versions.

1. Collect every line that gives a medicine with a storage time or temperature. Write each one as a plain sentence on its own line: medicine, form, number with its unit, condition. A bare field such as `"room_temp_days": 30` is not read, and two medicines on one line can be mixed up.
2. Send all the lines to Perse's `check-storage-text` in one call, before you create or change anything.
3. Do what each answer says:
   - "You may repeat it": write the number as it is.
   - "Do not repeat it": write the label's number and temperature from the sentence Perse quotes, and the label version.
   - Anything else, or no answer for a line: leave that line out, and tell the person why.
4. Do not write the old number on the page, not even as a note. Say in your reply what you changed and why.
5. If Perse cannot be reached, say so and write no storage number.

Perse covers US FDA labels only. It gives no medical advice, and neither do you.
