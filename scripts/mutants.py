# Mutation check: each mutant breaks one safety rule in a copy of the repo,
# and the unit tests must fail for every one.  Usage: python3 scripts/mutants.py [repo] [name-prefix ...]
import sys, shutil, subprocess, os, re
import tempfile
repo = sys.argv[1] if len(sys.argv) > 1 else '.'
work = os.path.join(tempfile.mkdtemp(prefix='perse-mutants-'), 'w')
M = [
 ('M1-diluent', 'src/resolver/forms.js', r"if (NOT_A_PRODUCT_FORM.test(before)) continue;", ''),
 ('M2-specific', 'src/resolver/resolve.js', r"if (named.length) return named;", ''),
 ('M3-special-use', 'src/resolver/conditions.js', r"if (pageSpecial !== lineSpecial) return false;", ''),
 ('M4-notinlabel', 'src/resolver/resolve.js', r"if (unknown.length) {", 'if (false) {'),
 ('M5-storage', 'src/resolver/spl.js', r"if (values.length === 0 || !STORAGE.test(s)) continue;", 'if (values.length === 0) continue;'),
 ('M6-multivalue', 'src/resolver/resolve.js', r"if (values.length > 1) {", 'if (false) {'),
 ('M7-dose', 'src/resolver/forms.js', r"(!a.dose || !b.dose || a.dose === b.dose) &&", ''),
 ('M8-variant', 'src/resolver/resolve.js', r"if (wrongVariant) {", 'if (false) {'),
 ('M9-clauseforms', 'src/resolver/resolve.js', "      if (f.length) return f;\n      break;", '      break;'),
 ('M10-pump', 'src/resolver/conditions.js', r"|\bpump\b|reservoir|infusion set|\btubing\b/i;", '/i;'),
 ('M11-shipping', 'src/resolver/conditions.js', "if (SHIPPING.test(text)) use = 'shipping';\n  else if", 'if'),
 ('M12-strength', 'src/resolver/resolve.js', "label.nameText ?? ", ''),
 ('M13-prevcellforms', 'src/resolver/resolve.js', "return prev.length ? prev : findForms(text);", 'return findForms(text);'),
 ('M14-orsplit', 'src/resolver/spl.js', r"|\s+or\s+(?=\d)", ''),
 ('H1-currentfirst', 'src/history/timeline.js', "if (current.result.status === STATUS.CURRENT) {", 'if (false) {'),
 ('H2-lastmatch', 'src/history/timeline.js', "if (runs[i].result.status === STATUS.CURRENT) { last = i; break; }", 'if (runs[i].result.status === STATUS.CURRENT) { last = i; }'),
 ('H3-manualguard', 'src/history/timeline.js', "if (current.result.status === STATUS.NEEDS_MANUAL && !(formGone && last >= 0)) {", 'if (false) {'),
 ('H4-direction', 'src/history/timeline.js', "direction: days > mismatch.value ? DIRECTION.LOOSER : DIRECTION.STRICTER,", 'direction: DIRECTION.STRICTER,'),
 ('H5-sort', 'src/history/timeline.js', "    .sort((a, b) => a.version - b.version)\n", ''),
 ('H6-missing-null', 'src/dailymed/client.js', "if (res.status === 404) return null;", ''),
 ('H7-notzip', 'src/dailymed/client.js', "if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null;", ''),
 ('H8-largest', 'src/dailymed/client.js', ".sort((a, b) => b[1].length - a[1].length)", ''),
 ('P1-variant-next', 'src/products/catalog.js', "if (VARIANT_NEXT.test(text.slice(e, e + 16)) && !VARIANT_IN.test(n.name)) continue;", ''),
 ('P2-two-products', 'src/page/claims.js', "if (new Set(pool.map((p) => p.setId ?? `generic:${p.name}`)).size === 1) {", 'if (pool.length) {'),
 ('P3-heading', 'src/page/claims.js', "if (h.size === 1) { product = headingProducts[0]; from = 'heading'; }\n        else if", 'if'),
 ('P4-storage-filter', 'src/page/claims.js', "if (!STORAGE.test(seg.text) && seg.kind !== 'row') return;", ''),
 ('P5-header-prefix', 'src/page/claims.js', "(header?.[i] && i > 0 ? `${header[i]}: ${x}` : x)", 'x'),
 ('P6-longest-first', 'src/products/catalog.js', "names.sort((a, b) => b.name.length - a.name.length);", ''),
 ('A1-bisect-direction', 'src/app/labels.js', "if (hit) lo = pick; else hi = pick;", 'if (hit) hi = pick; else lo = pick;'),
 ('A2-gallop-anchor', 'src/app/labels.js', "if (hit) { lo = i; break; }", 'if (hit) break;'),
 ('A9-gallop-step', 'src/app/labels.js', "step *= 2;", ''),
 ('A3-missing-skip', 'src/app/labels.js', "if (hit === null) continue;\n        if (hit) lo", 'if (hit) lo'),
 ('A4-cap', 'src/app/labels.js', "if (tries >= MAX_VERSIONS_BACK) return undefined;", ''),
 ('A5-label-cache', 'src/app/labels.js', "if (refresh || !rec || now() - rec.checkedAt > DAY) {", 'if (true) {'),
 ('A6-dismissed', 'src/app/check.js', "if (dismissed.has(id)) {", 'if (false) {'),
 ('A7-narrow-reopen', 'src/app/watch.js', "if (newest.version > heldVersion) {", 'if (true) {'),
 ('T1-fridge', 'src/resolver/temperature.js', "const ROOM_MIN_C = 10;", 'const ROOM_MIN_C = 0;'),
 ('T2-special', 'src/resolver/temperature.js', "    .filter((q) => !SPECIAL.has(detectCondition(q).use));", ';'),
 ('T3-slack', 'src/resolver/temperature.js', "if (pageMax.c <= labelMax.c + 0.6) return null;", 'if (pageMax.c < labelMax.c) return null;'),
 ('T4-howsupplied', 'src/resolver/temperature.js', "...String(label.nameText ?? '').split(", '...[].concat('),
 ('T5-range-top', 'src/resolver/temperature.js', "const c = toC(Number(m[3]), m[4]);", 'const c = toC(Number(m[1]), m[4]);'),
 ('T6-wired', 'src/app/labels.js', "if (temperature) return", 'if (false) return'),
 ('C1-room-temp', 'src/resolver/conditions.js', "\\broom[- ]temp\\b|", ''),
 ('C2-removing', 'src/resolver/conditions.js', "remov(?:e|ed|ing|al) from", 'removed? from'),
 ('C3-bare-rt', 'src/resolver/conditions.js', "(?<![\\d.])(?:25|27|30|77|80|86)\\s*(?:°|degrees?)\\s*[CF]|", ''),
 ('S1-ppi-fallback', 'src/resolver/spl.js', "  if (lines.length === 0) {\n    sentenceBlocks", "  if (false) {\n    sentenceBlocks"),
 ('S2-ppi-only-fallback', 'src/resolver/spl.js', "const prescriber = (b) => b.section !== 'PPI';", 'const prescriber = () => true;'),
 ('R1-lend-same-temp', 'src/resolver/resolve.js', "if (cond.temp && w.temp && w.temp !== cond.temp) w.use = null;", ''),
 ('Q1-casebreak', 'src/products/catalog.js', ".replace(/([a-z])([A-Z])/g, '$1 $2')", ''),
 ('Q2-row-other-thing', 'src/page/claims.js', "} else if (!(seg.kind === 'row' && rowNamesOtherThing(seg.text))) {", '} else {'),
 ('Q3-fridge-no-degree', 'src/resolver/conditions.js', "(?:°|degrees|[CF]\\b)/i;", '°/i;'),
 ('Q4-words-unit', 'src/resolver/temperature.js', "const UNIT = String.raw`\\s*(?:°|º|˚|degrees?)?\\s*([CF])(?:elsius|ahrenheit)?\\b`;", "const UNIT = String.raw`\\s*(?:°|º|˚|degrees?)?\\s*([CF])\\b`;"),
 ('Q5-le-sign', 'src/resolver/temperature.js', "(?:[≤<]=?|\\b(?:up to", "(?:\\b(?:up to"),
 ('Q6-stable-id', 'src/app/ids.js', "c.text.slice(Math.max(0, c.at - 48), c.at)", 'String(c.index)'),
 ('Q7-watch-behind', 'src/app/watch.js', ".filter((u) => (u.value.labelVersion ?? -1) < label.version)", '.filter(() => newest.version > heldVersion)'),
 ('G1-biosimilar', 'src/products/catalog.js', "if (n.generic && /^-[a-z]{4}\\b/i.test(text.slice(e, e + 6))) continue;", ''),
 ('G2-every-label', 'src/app/check.js', "answers.every((a) => a.verdict === VERDICT.CURRENT)", 'answers.some((a) => a.verdict === VERDICT.CURRENT)'),
 ('G3-salt', 'src/products/catalog.js', "if (bare !== t && bare.length >= 4) out.add(bare);", ''),
 ('G4-swab', 'src/products/catalog.js', "|alcohol|swab/", '/'),
 ('G5-wrong-every', 'src/app/check.js', "answers.every((a) => wrong.includes(a.verdict))", 'false'),
 ('B1-before-after', 'src/history/timeline.js', "since: { lastRight: withQuote(was), firstWrong: withQuote(next) },", 'since: { lastRight: at(was), firstWrong: at(next) },'),
 ('A8-use-keys', 'src/app/watch.js', "listKeys(`use:${setId}:`)", "listKeys('use:')"),
 ('W1-bisect-dir', 'src/app/written.js', "if (h.has(id)) hi = mid; else lo = mid;", "if (h.has(id)) lo = mid; else hi = mid;"),
 ('W2-relation', 'src/app/written.js', "if (w >= changed) {", "if (w < changed) {"),
 ('W3-date-once', 'src/app/check.js', "flagged.filter((f) => !known.has(f.id))", "flagged"),
 ('W4-read-cap', 'src/app/written.js', "if (reads >= MAX_PAGE_READS) return undefined;", ""),
 ('W5-wired', 'src/app/check.js', "if (toDate.length && pageHistory)", "if (false)"),
 ('F1-newer-gap', 'src/app/labels.js', "for (let gap = newerGap(); gap && tries < MAX_VERSIONS_BACK; gap = newerGap())", "for (let gap = null; gap;)"),
 ('F2-unread-count', 'src/app/labels.js', "if (!tried.has(j)) unread += 1;", "unread += 1;"),
 ('D1-hyphen-day', 'src/resolver/durations.js', "\\)?\\s*-?\\s*([Dd]ay", "\\)?\\s*([Dd]ay"),
 ('D2-bracket-dup', 'src/resolver/durations.js', "if (prev && sameDays(prev.days, d.days) && /^\\s*\\(\\s*$/.test(text.slice(prev.end, d.start))) continue;", ""),
 ('D3-words', 'src/resolver/durations.js', "for (const m of text.matchAll(WORD)) {", "for (const m of []) {"),
 ('D4-lend-before', 'src/resolver/spl.js', "if (!condition.temp && before?.condition.temp", "if (false && before?.condition.temp"),
 ('PR1-maker-first', 'src/dailymed/client.js', ".sort((a, b) => b.version - a.version)", ".sort(() => 0)"),
 ('PR2-known', 'src/app/products.js', " || known.some((e) => e.setId === setId)", ""),
 ('X1-keep-who', 'src/app/check.js', "dismissals: Object.fromEntries(Object.entries(previous?.dismissals ?? {}).filter(([k]) => dismissed.has(k))),", "dismissals: {},"),
 ('AO1-exact', 'src/app/labels.js', "exact: nextNumber === v.version + 1", "exact: true"),
 ('AO2-today', 'src/app/labels.js', "if (curDate && Date.parse(curDate) <= t)", "if (false)"),
 ('AO3-page-then', 'src/app/asof.js', ".filter((v) => Date.parse(v.createdAt) <= t)", ""),
 ('F3-gap-rebisect', 'src/app/labels.js', "          await narrow();\n        }", "        }"),
]
survived = 0
only = sys.argv[2:]
for name, f, old, new in M:
    if only and not any(name.startswith(o) for o in only): continue
    shutil.rmtree(work, ignore_errors=True); shutil.copytree(repo, work, ignore=shutil.ignore_patterns('.git', 'node_modules', 'graphify-out')); os.symlink(os.path.abspath(os.path.join(repo, 'node_modules')), os.path.join(work, 'node_modules'))
    p = os.path.join(work, f); s = open(p).read()
    old = old.replace('\\n', '\n')
    if old not in s: print(name, 'PATCH NOT FOUND'); survived = 1; continue
    open(p, 'w').write(s.replace(old, new, 1))
    out = subprocess.run(['node', '--test', 'test/*.test.js'], cwd=work, capture_output=True, text=True).stdout
    fails = re.search(r'^# fail (\d+)', out, re.M).group(1)
    print(f'{name} -> failing tests: {fails}'); survived |= fails == '0'
shutil.rmtree(work, ignore_errors=True); sys.exit(1 if survived else 0)
