import React, { useMemo, useState } from 'react';
import { getSelectedSourceId } from '../lib/source.js';
import { currentBinding, setDefaultBinding } from '../lib/sourceBinding.js';

export default function SaveReportDialog({ open, onClose, onSave, initial }) {
    const [name, setName] = useState((initial && initial.name) || '');
    const [mode, setMode] = useState((initial && initial.sourceBinding && initial.sourceBinding.mode) || currentBinding().mode);
    const curSid = getSelectedSourceId() || 'DEFAULT';
    const canSave = useMemo(() => name.trim().length > 0, [name]);

    const save = () => {
        const binding = mode === 'bind' ? { mode: 'bind', sourceId: curSid } : { mode: 'follow' };
        const payload = Object.assign({}, initial || {}, { name, sourceBinding: binding });
        setDefaultBinding(binding);
        onSave(payload);
    };

    if (!open) return null;

    return (
        <div className="modal">
            <div className="card" style={{ minWidth: 420 }}>
                <h3>Save Report</h3>
                <div className="row">
                    <label>Report name</label>
                    <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sales by Branch (MTD)" />
                </div>
                <div className="row" style={{ marginTop: 12 }}>
                    <label>Source binding</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <label>
                            <input type="radio" name="bind" checked={mode === 'follow'} onChange={() => setMode('follow')} />
                            {' '}Follow current source
                        </label>
                        <label>
                            <input type="radio" name="bind" checked={mode === 'bind'} onChange={() => setMode('bind')} />
                            {' '}Bind to current source: <code>{curSid}</code>
                        </label>
                    </div>
                </div>
                <div className="row" style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button onClick={onClose}>Cancel</button>
                    <button disabled={!canSave} onClick={save}>Save</button>
                </div>
            </div>
        </div>
    );
}
