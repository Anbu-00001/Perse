// One error line per failed handler, for the Forge log. Error text can quote what a
// request returned, so anything in quotes is dropped and the line is cut short: the
// log never holds page text.
export function errorLine(name, e) {
  const msg = String(e?.message ?? e).replace(/(["“'‘])[^"”'’]*(["”'’])/g, '"…"').slice(0, 160);
  return `${name} failed: ${e?.name ?? 'Error'}: ${msg}`;
}

/** Runs fn; on failure logs errorLine with console.error and throws the same error. */
export async function logged(name, fn, log = console.error) {
  try {
    return await fn();
  } catch (e) {
    log(errorLine(name, e));
    throw e;
  }
}
