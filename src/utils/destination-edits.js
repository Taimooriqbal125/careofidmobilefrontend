export function buildDestinationEdits(items, providers, values, removed) {
  const edits = [];
  const known = new Set(items.map((item) => item.providerId));
  for (const item of items) {
    if (removed[item.providerId]) { edits.push({ providerId: item.providerId, operation: 'remove' }); continue; }
    const rawValue = values[item.providerId] ?? item.value;
    if (rawValue !== item.value) {
      const value = rawValue.trim();
      if (!value) throw new Error('Use Remove for a saved destination; values cannot be blank.');
      if (item.providerStatus !== 'active') throw new Error('Unavailable providers can only be removed or left unchanged.');
      edits.push({ providerId: item.providerId, operation: 'set', value });
    }
  }
  for (const provider of providers) {
    if (known.has(provider.id)) continue;
    const value = (values[provider.id] || '').trim();
    if (value) edits.push({ providerId: provider.id, operation: 'set', value });
  }
  return edits;
}
