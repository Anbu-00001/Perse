# The Perse agent uses its rovo:skill: live run, 2026-12-12

Test site, about 00:50 IST, Rovo chat in Confluence, agent "Perse", after the deploy at 00:48 IST that added the `rovo:skill` module `perse-label-check` (source `skills/perse-label-check/SKILL.md`). Run by an AI browser assistant working for the builder; replies copied word for word.

Asked: "Is this sentence right: Toujeo SoloStar, once opened, 42 days at room temperature?"

The reply's verdict: "Wrong: waste (out of date: an older label version gave it). Do not repeat it: the label says 56 days (label version 25, Jun 12, 2025)." It says 42 days was last right in label version 9 (Mar 27, 2018) and changed to 56 days in version 10 (Oct 31, 2018), and quotes the label line.

Rovo's debug view ("Debug response"), estimated Rovo credits 10, tools used:
1. "Read Skills for agents" (0.71 s): output begins "[Skill ACTIVATED: perse-perse-label-check]", then the skill's instructions (name, description, `allowed-tools: answer-storage-question check-storage-text page-storage-findings prepare-storage-fix`, the rules).
2. "Check storage text" (3.24 s): Perse's action.

The agent's profile lists Skills: "Perse: Perse Label Check", and Tools (7): Answer storage question, Apply storage fix, Check storage text, Page storage findings, Prepare storage fix, Space storage findings, Write storage chart.

A skill declared by an app is used by the agent that lists it in its `skills`; we do not claim other agents can load it.
