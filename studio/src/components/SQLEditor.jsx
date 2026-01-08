import Editor from '@monaco-editor/react'

/**
 * SQL Editor Component using Monaco
 * Provides syntax highlighting and editing for SQL
 */
export function SQLEditor({
    value,
    onChange,
    height = '300px',
    readOnly = false,
    theme = 'vs'  // 'vs', 'vs-dark', or 'hc-black'
}) {
    const options = {
        minimap: { enabled: false },
        fontSize: 14,
        lineNumbers: 'on',
        scrollBeyondLastLine: false,
        automaticLayout: true,
        readOnly,
        wordWrap: 'on',
        tabSize: 2,
        insertSpaces: true,
        formatOnPaste: true,
        formatOnType: true
    }

    return (
        <div className="border border-gray-300 rounded-md overflow-hidden">
            <Editor
                height={height}
                defaultLanguage="sql"
                value={value}
                onChange={onChange}
                options={options}
                theme={theme}
            />
        </div>
    )
}
