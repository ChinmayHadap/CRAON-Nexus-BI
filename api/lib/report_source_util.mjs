export function pickSourceIdForReport(reportMeta, currentSourceId) {
  const bind = reportMeta?.sourceBinding;
  if (!bind || bind.mode === 'follow') return currentSourceId || 'DEFAULT';
  if (bind.mode === 'bind' && bind.sourceId) return bind.sourceId;
  return currentSourceId || 'DEFAULT';
}
