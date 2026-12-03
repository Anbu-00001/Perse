# R12 live: "prepare a fix" through the MCP server (2026-12-03, dev 5.52.0)

Page: the fictional "Acme standard response SR-014: Enbrel at room temperature" (page 3670021), written 2026-12-02 and last checked by Perse 5.45.0 (checker version 1).
Client: an outside MCP client (Claude Code) calling the Perse MCP server on the development install.

1. `prepare-storage-fix` 3670021, 12:59 UTC:
   > This page was last checked by an older version of Perse. It is being checked again now; ask again in a minute for the changes to make.
2. About a minute later, `page-storage-findings` 3670021 returned the new check (12:59 UTC): "14 days" for ENBREL, Wrong: waste, last right in version 198 (May 06, 2022), changed in version 199 (Jul 04, 2022), written after the label had changed.
3. `prepare-storage-fix` 3670021 again:
   > Prepared from Perse's check of 2026-12-03T12:59 UTC. Nothing was changed.
   >
   > 1. "14 days" for ENBREL -> 30 days, per label version 219 (Nov 25, 2026). Label: "...for a maximum single period of 30 days is permissible, with protection from light and sources of heat." In: "...for a maximum single period of 14 days. Once Enbrel has reached room temperature..."
   >
   > To apply a change: open the page, click Perse in the byline, press "Use the label's ... days" on that row, then "Change it". ...

The page was not changed (still version 1). This shows the recheck of an old record when it is read, and the prepared fix with the current label version and its exact sentence.
