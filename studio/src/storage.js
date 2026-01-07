export function listReports() {
  try { return JSON.parse(localStorage.getItem("nexus_saved_reports") || "[]"); } catch { return []; }
}
export function saveReport(cfg) {
  const list = listReports().filter(r => r.id !== cfg.id);
  list.push(cfg);
  localStorage.setItem("nexus_saved_reports", JSON.stringify(list));
}
export function setPinned(id, pinned) {
  const list = listReports().map(r => r.id === id ? { ...r, pinned } : r);
  localStorage.setItem("nexus_saved_reports", JSON.stringify(list));
}
export function pinnedReports() {
  return listReports().filter(r => r.pinned);
}