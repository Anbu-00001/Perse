/** A page's address on this site; without the site's address, the path alone. */
export function pageUrl(site, id) {
  return `${String(site ?? '').replace(/\/+$/, '')}/wiki/pages/viewpage.action?pageId=${encodeURIComponent(String(id))}`;
}
