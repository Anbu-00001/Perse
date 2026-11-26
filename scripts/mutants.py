# Mutation check: each mutant breaks one safety rule in a copy of the repo,
# and the unit tests must fail for every one.  Usage: python3 scripts/mutants.py [repo]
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
]
survived = 0
for name, f, old, new in M:
    shutil.rmtree(work, ignore_errors=True); shutil.copytree(repo, work, ignore=shutil.ignore_patterns('.git'))
    p = os.path.join(work, f); s = open(p).read()
    if old not in s: print(name, 'PATCH NOT FOUND'); survived = 1; continue
    open(p, 'w').write(s.replace(old, new, 1))
    out = subprocess.run(['node', '--test', 'test/*.test.js'], cwd=work, capture_output=True, text=True).stdout
    fails = re.search(r'^# fail (\d+)', out, re.M).group(1)
    print(f'{name} -> failing tests: {fails}'); survived |= fails == '0'
shutil.rmtree(work, ignore_errors=True); sys.exit(1 if survived else 0)
