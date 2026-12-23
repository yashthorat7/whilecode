import { X } from 'lucide-react';

export default function InputList({ testCases, removeTestCase, updateTestCase, fontSize = 14 }) {
  return (
    <div className="panel-list">
      {testCases.map(tc => (
        <div
          key={tc.id}
          style={{ fontSize }}
          className="group relative flex h-[2.5em] items-center px-[0.5em]"
        >
          <input
            type="text"
            style={{ fontSize, color: 'var(--text-primary)' }}
            className="w-full min-w-0 bg-transparent font-mono outline-none"
            placeholder=""
            value={tc.input}
            onChange={e => updateTestCase(tc.id, { input: e.target.value })}
            spellCheck={false}
          />
          {testCases.length > 1 && (
            <button
              onClick={() => removeTestCase(tc.id)}
              className="icon-btn ml-1 shrink-0 bg-transparent opacity-0 group-hover:opacity-100 max-md:opacity-100 md:group-hover:opacity-100"
            >
              <X className="h-3.5 w-3.5 text-zinc-500 hover:text-zinc-200" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
