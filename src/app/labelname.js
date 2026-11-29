/** A label's product name from its title ("...needed to use ADMELOG safely..." -> "ADMELOG"). */
export function labelName(title) {
  const m = /needed to use (.+?) safely/i.exec(title ?? '');
  return (m ? m[1] : title ?? '').trim().slice(0, 90);
}
