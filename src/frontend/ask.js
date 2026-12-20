// Shown when a call to Perse fails or runs past Forge's time limit (25 seconds for a screen).
export const NO_ANSWER = 'Perse did not answer in time. Try again.';

/** A call that always settles: the reply, or { error } when the call itself fails. */
export const asker = (invoke) => async (name, payload) => {
  try { return await invoke(name, payload); } catch { return { error: NO_ANSWER }; }
};

/** A list from a call that may have failed. */
export const listOf = (r) => (Array.isArray(r) ? r : []);
