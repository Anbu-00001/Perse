// The Perse agent in Rovo chat, opened from a Perse screen with a question already written
// (rovo.open in @forge/bridge). A person still sends it, and Rovo asks before any page changes.
const agent = (prompt) => ({ type: 'forge', agentKey: 'perse-agent', agentName: 'Perse', prompt });

export const ASK_PAGE = agent('Is this page right? Check its storage numbers against the FDA label.');
/** With a change ready, one message asks for all of it, so Rovo's confirm card is the next thing seen (reviews 35 and 36). */
export const FIX_PAGE = agent('Prepare the fix for every storage number on this page that does not match the FDA label, then apply all of the changes. I will confirm them on your card.');
/** What the popup's button asks: the fix, when Perse has a label number to put; else the question. */
export const askFor = (findings) => ((findings ?? []).some((f) => f.direction && Number.isInteger(f.labelDays) && !f.fixBlocked && !f.fixed) ? FIX_PAGE : ASK_PAGE);

/** The question for a whole space. The overview is outside every space, so the space is named. */
export const askSpace = (key) => agent(`What is out of date in the Confluence space ${key}? Check its storage numbers against the FDA label.`);
