const KEY = 'nexus.sourceId';

let currentSourceId = null;
let listeners = [];

export function getSelectedSourceId() {
    if (currentSourceId) return currentSourceId;
    const sid = localStorage.getItem(KEY);
    currentSourceId = sid || 'DEFAULT';
    return currentSourceId;
}

export function setSelectedSourceId(sid) {
    currentSourceId = sid;
    if (sid) localStorage.setItem(KEY, sid);
    else localStorage.removeItem(KEY);
    listeners.forEach(fn => fn(sid));
}

export function onSourceChange(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter(x => x !== fn); };
}

/**
 * Helper to decorate fetch init with the x-source-id header.
 * Use inside your apiFetch wrapper.
 */
export function withSourceHeader(init) {
    const sid = getSelectedSourceId();
    // Ensure headers is an object or Headers
    let headers;
    if (init && init.headers) {
        if (init.headers instanceof Headers) headers = init.headers;
        else headers = new Headers(init.headers);
    } else {
        headers = new Headers();
    }

    if (sid) headers.set('x-source-id', sid);

    // Return plain object if init was plain object, specifically for axios or fetch
    // But axios takes plain object for headers. Fetch takes Headers or object.
    // The original helper returned RequestInit which is for fetch.
    // We need to support what the client uses.
    const newHeaders = {};
    headers.forEach((v, k) => newHeaders[k] = v);

    return { ...init, headers: newHeaders };
}
