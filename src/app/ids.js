// Finding ids: stable when text is added elsewhere on the page.

// A finding keeps its id when text is added elsewhere on the page: the id is
// built from the product, the number and the words just before it.
const fingerprint = (c) => `${c.product?.setId ?? 'none'}|${c.days}|${c.text.slice(Math.max(0, c.at - 48), c.at).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
export const findingId = (c) => {
  let h = 0;
  for (const ch of fingerprint(c)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return `f${(h >>> 0).toString(36)}`;
};
