// The title under the page title, computed when the page loads. Its own entry
// module, so a cold start loads the summary code only, not index.js and its
// 3.5 MB label copy. In the second JSM run (2026-12-12) Confluence showed the
// plain title although this function had found the finished check.
import { kvs } from '@forge/kvs';
import { bylineTitle } from './app/check.js';

export async function bylineProps(payload) {
  const context = payload?.context ?? payload;
  const pageId = context?.extension?.content?.id ? String(context.extension.content.id) : null;
  const record = pageId ? await kvs.get(`page:${pageId}`) : null;
  // Key names only (no values), so a title without counts can be traced to a missing page id or record.
  console.log(`byline-props page ${pageId ?? 'none'} record ${record ? 'yes' : 'no'} keys ${Object.keys(payload ?? {}).join(',')}`);
  return { title: bylineTitle(record) };
}
