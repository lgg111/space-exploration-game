// The discovery log: every scan and collection the expedition records, newest
// first. It is the game's memory — and one of the four things the screenshots
// must show. Kept to the last 8 entries so the panel never overflows.
const MAX_ENTRIES = 8;

/** An empty log. */
export function makeLog() {
  return { entries: [] };
}

/** Add an entry. `text` is what the panel shows; `tone` colours it. */
export function addEntry(log, text, tone) {
  log.entries.unshift({ text, tone: tone || 'info', at: Date.now() });
  if (log.entries.length > MAX_ENTRIES) log.entries.length = MAX_ENTRIES;
}

/** The entries newest first, for the panel to draw. */
export function entries(log) {
  return log.entries;
}
