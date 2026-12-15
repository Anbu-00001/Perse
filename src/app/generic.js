// "Show medicines by generic name": brand names and device marks in what Perse
// shows or writes become the generic name and strength ("TOUJEO" -> "insulin
// glargine U-300"). For teams whose pages and films may not name another
// company's brand. The label itself is unchanged; its DailyMed link still names it.

// Device marks in label text, longest first; each becomes a plain word.
const DEVICES = [
  ['Junior KwikPen', 'pen'], ['Max SoloStar', 'pen'], ['Sensoready Pen', 'pen'], ['Tempo Pen', 'pen'],
  ['KwikPen', 'pen'], ['Kwik Pen', 'pen'], ['FlexTouch', 'pen'], ['SoloStar', 'pen'], ['FlexPen', 'pen'],
  ['PenFill', 'cartridge'], ['PumpCart', 'cartridge'], ['SureClick', 'autoinjector'], ['PushTouch', 'autoinjector'], ['Onpro', 'on-body injector'],
];

// Fields that carry ids or keys, not words a person reads.
const KEEP = new Set(['key', 'id', 'setId', 'pageId', 'findingId', 'accountId', 'by', 'slug', 'spaceKey', 'url', 'href', 'link', 'code', 'verdict', 'direction', 'state']);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const plain = (s) => s.replace(/\s+/g, ' ').trim();

/** The generic display name of one catalog entry: its nonproprietary name, plus strength. */
export function genericName(p) {
  const generics = p.generics ?? [];
  const own = (p.names ?? []).find((n) => generics.some((g) => n.toLowerCase().startsWith(g.toLowerCase())));
  const base = (own ?? generics[0] ?? '').replace(/^insulin human$/i, 'human insulin') || null;
  if (!base) return null;
  const strength = (p.strengths ?? []).length === 1 ? ` ${p.strengths[0]}` : '';
  // A premix keeps its ratio: "Humalog Mix75/25" is not "Humalog Mix50/50".
  const mix = (p.names ?? []).map((n) => n.match(/(\d+)\s*\/\s*(\d+)/)).find((m) => m && Number(m[1]) + Number(m[2]) === 100);
  return `${base}${strength}${mix ? ` mix ${mix[1]}/${mix[2]}` : ''}`;
}

/** A function turning brand names in a string into generic names, for this catalog. */
export function genericNamer(catalog) {
  const products = catalog?.entries ?? catalog?.products ?? catalog ?? [];
  const shown = new Map();
  for (const p of products) {
    const g = genericName(p);
    if (!g) continue;
    shown.set(g, [...(shown.get(g) ?? []), p]);
  }
  const pairs = [];
  for (const [g, ps] of shown) {
    for (const p of ps) {
      // Two labels with the same generic and strength (two makers' human insulin)
      // stay apart by the start of their DailyMed set id, which anyone can look up.
      const name = ps.length > 1 ? `${g} (DailyMed label ${String(p.setId).slice(0, 4)})` : g;
      const generics = (p.generics ?? []).map((x) => x.toLowerCase());
      for (const n of p.names ?? []) {
        const low = n.toLowerCase();
        if (generics.some((x) => low.startsWith(x))) continue;
        pairs.push([plain(n), name, generics]);
      }
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  // "NovolinR" is written "Novolin R" on pages: a space may sit where the case turns.
  const loose = (n) => escape(n).replace(/ /g, '\\s*').replace(/([a-z])([A-Z])/g, '$1\\s*$2');
  // "Toujeo (insulin glargine)" would read "insulin glargine U-300 (insulin glargine)": drop the echo.
  const tests = pairs.map(([n, g, gs]) => [new RegExp(`(?<![\\w-])${loose(n)}(?![\\w-])(?:\\s*\\((?:${gs.map(escape).join('|')})[^)]*\\))?`, 'gi'), g]);
  const devices = DEVICES.map(([d, w]) => [new RegExp(`(?<![\\w-])${loose(d)}(?:\\s+(?:pens?|${w}s?))?(?![\\w-])`, 'gi'), w]);
  return (text) => {
    if (typeof text !== 'string' || !text) return text;
    let out = text.replace(/[®™]/g, '');
    for (const [re, g] of tests) out = out.replace(re, g);
    for (const [re, w] of devices) out = out.replace(re, w);
    return out;
  };
}

/** `value` with every readable string passed through `name`; ids and keys untouched. */
export function mapStrings(value, name, field = '') {
  if (typeof value === 'string') return KEEP.has(field) ? value : name(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, name, field));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = mapStrings(v, name, k);
    return out;
  }
  return value;
}

/**
 * The "(DailyMed label 49e5)" that keeps two labels with one generic name apart says nothing when
 * the whole answer is about one label (the byline read "denosumab (DailyMed label 49e5)"), so it goes.
 */
export function dropLoneId(value) {
  const ids = new Set(); const mark = / \(DailyMed label ([0-9a-f]{4})\)/g;
  mapStrings(value, (s) => { for (const m of s.matchAll(mark)) ids.add(m[1]); return s; });
  return ids.size === 1 ? mapStrings(value, (s) => s.replace(mark, '')) : value;
}
