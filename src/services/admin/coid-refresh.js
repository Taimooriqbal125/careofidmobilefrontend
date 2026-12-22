let revision = 0;
const listeners = new Set();
export function markCoidQueuesChanged() { revision += 1; listeners.forEach((listener) => listener()); }
export function getCoidQueuesRevision() { return revision; }
export function subscribeCoidQueues(listener) { listeners.add(listener); return () => listeners.delete(listener); }
