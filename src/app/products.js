// Products a site adds itself. A person searches DailyMed by name, picks one
// label, and Perse reads that label's own brand and generic names. Each added
// product records who added it and when.

import { DOMParser } from '@xmldom/xmldom';
import { entryFromLabelDoc } from '../products/catalog.js';
import { searchLabels, currentLabelXml } from '../dailymed/client.js';

const KEY = 'catalog:custom';
const MAX_CUSTOM = 200;

export async function searchProducts(name, { fetch }) {
  const q = String(name ?? '').trim();
  if (q.length < 3) return { error: 'Type at least 3 letters of the product name.' };
  return { results: await searchLabels(fetch, q) };
}

export async function addProduct(setId, { store, fetch, by, known = [], now = Date.now }) {
  if (!/^[0-9a-f-]{36}$/i.test(String(setId))) return { error: 'Not a DailyMed set id.' };
  const list = (await store.get(KEY)) ?? [];
  if (list.some((e) => e.setId === setId) || known.some((e) => e.setId === setId)) return { error: 'Perse already knows this product.' };
  if (list.length >= MAX_CUSTOM) return { error: `At most ${MAX_CUSTOM} added products.` };
  let xml;
  try { xml = await currentLabelXml(fetch, setId); } catch { xml = null; }
  if (!xml) return { error: 'DailyMed has no current label for that set id.' };
  const doc = new DOMParser({ onError: () => {} }).parseFromString(xml, 'text/xml');
  const entry = entryFromLabelDoc(doc, `custom-${setId.slice(0, 8)}`);
  if (!entry || entry.setId !== setId) return { error: 'Could not read product names from that label.' };
  const added = { ...entry, addedBy: by ?? null, addedAt: new Date(now()).toISOString() };
  await store.set(KEY, [...list, added]);
  return { added };
}

// Removing a product stops checks of its numbers on every page, so who did it is kept.
export async function removeProduct(setId, { store, by = null, now = Date.now }) {
  const list = (await store.get(KEY)) ?? [];
  const gone = list.filter((e) => e.setId === setId);
  const next = list.filter((e) => e.setId !== setId);
  await store.set(KEY, next);
  if (gone.length) {
    const log = (await store.get('products:removed')) ?? [];
    await store.set('products:removed', [...log, { setId, names: gone[0].names ?? [], by, at: new Date(now()).toISOString() }].slice(-50));
  }
  return { removed: gone.length };
}

export async function listProducts({ store }) {
  return (await store.get(KEY)) ?? [];
}
