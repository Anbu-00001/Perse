// Perse's dated copy of DailyMed (built by scripts/build-label-copy.js).
//
// DailyMed never changes an archived label version, so an old version read
// from the copy is the same file the archive would send: the first check on a
// new site reads only each label's current version and its version list live.
// The current label is always read live; only when DailyMed cannot be reached
// does Perse fall back to the copy, and every verdict then says so.

export const COPY_FORMAT = 1;

/** The parts of a parsed label Perse keeps. */
export const slim = (label) => ({
  setId: label.setId,
  version: label.version,
  effectiveDate: label.effectiveDate,
  title: label.title,
  nameText: label.nameText,
  lines: label.lines,
  inventory: label.inventory,
  ...(label.ambientText ? { ambientText: label.ambientText } : {}),
  ...(label.singleUse ? { singleUse: label.singleUse } : {}),
  ...(label.leaflet ? { leaflet: label.leaflet } : {}),
});

// Two versions whose storage lines are the same are kept once.
const sameLines = (a, b) => JSON.stringify([a.lines, a.inventory, a.title, a.nameText]) === JSON.stringify([b.lines, b.inventory, b.title, b.nameText]);

/**
 * One product's entry: newest first; a version equal to the next newer kept one
 * points at it (`sameAs`) instead of repeating its lines.
 * @param {string} key
 * @param {{version:number, publishedDate:string, label?:object, missing?:boolean}[]} versions
 */
export function copyEntry(key, versions) {
  const out = [];
  let kept = null;
  for (const v of [...versions].sort((a, b) => b.version - a.version)) {
    if (v.missing || (!v.label && v.sameAs == null)) { out.push({ version: v.version, publishedDate: v.publishedDate, missing: true }); continue; }
    if (v.sameAs != null) { out.push(v); continue; } // already deduplicated by an earlier build
    const label = slim(v.label);
    if (kept && sameLines(label, kept.label)) {
      out.push({ version: v.version, publishedDate: v.publishedDate, effectiveDate: label.effectiveDate, sameAs: kept.version });
    } else {
      kept = { version: v.version, label };
      out.push({ version: v.version, publishedDate: v.publishedDate, label });
    }
  }
  return { key, versions: out };
}

/** Lookups over a built copy. A missing or empty copy answers nothing. */
export function copyLookup(copy) {
  const products = copy?.format === COPY_FORMAT ? copy.products ?? {} : {};
  const entry = (setId) => products[setId]?.versions ?? [];
  const find = (setId, v) => entry(setId).find((x) => x.version === v);
  return {
    builtAt: copy?.builtAt ?? null,
    /** The version list as the copy saw it, newest first. */
    history: (setId) => entry(setId).map(({ version, publishedDate }) => ({ version, publishedDate })),
    /** One version's slim label, or null when the copy does not hold it. */
    version(setId, v) {
      const x = find(setId, v);
      if (!x || x.missing) return null;
      if (x.label) return { version: v, publishedDate: x.publishedDate, label: x.label };
      // A pointer can lead to another pointer (built over several runs): follow
      // it to the version that holds the lines, and stop on a loop.
      const seen = new Set();
      let base = null;
      for (let id = x.sameAs; id != null && !seen.has(id); id = find(setId, id)?.sameAs) {
        seen.add(id);
        base = entry(setId).find((y) => y.version === id && y.label) ?? null;
        if (base) break;
      }
      return base?.label ? { version: v, publishedDate: x.publishedDate, label: { ...base.label, version: v, effectiveDate: x.effectiveDate ?? null } } : null;
    },
    /** The newest version the copy holds. */
    latest(setId) {
      const top = entry(setId).find((x) => !x.missing);
      return top ? this.version(setId, top.version) : null;
    },
  };
}
