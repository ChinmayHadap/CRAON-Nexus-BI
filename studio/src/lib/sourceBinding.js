import { getSelectedSourceId } from './source.js';

export function currentBinding() {
    try {
        return JSON.parse(localStorage.getItem('nexus.sourceBinding.default') || '{"mode":"follow"}');
    } catch {
        return { mode: 'follow' };
    }
}

export function setDefaultBinding(b) {
    localStorage.setItem('nexus.sourceBinding.default', JSON.stringify(b));
}

export function resolveSourceForReport(reportMeta) {
    const cur = getSelectedSourceId() || 'DEFAULT';
    const bind = (reportMeta && reportMeta.sourceBinding) || currentBinding();
    if (bind.mode === 'bind') return bind.sourceId || cur;
    return cur;
}
