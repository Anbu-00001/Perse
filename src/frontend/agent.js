// The Perse agent in Rovo chat, opened from a Perse screen with a question already written
// (rovo.open in @forge/bridge). A person still sends it, and Rovo asks before any page changes.
const agent = (prompt) => ({ type: 'forge', agentKey: 'perse-agent', agentName: 'Perse', prompt });

export const ASK_PAGE = agent('Is this page right? Check its storage numbers against the FDA label.');

/** The question for a whole space. The overview is outside every space, so the space is named. */
export const askSpace = (key) => agent(`What is out of date in the Confluence space ${key}? Check its storage numbers against the FDA label.`);
