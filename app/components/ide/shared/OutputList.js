const STATUS_CLASS = {
  success: 'output-success',
  error: 'output-error',
  running: 'output-running',
};

export default function OutputList({ testCases, globalError, fontSize = 14 }) {
  return (
    <div className="panel-list select-text">
      {globalError && (
        <div
          className="px-[0.5em] py-[0.75em]"
          style={{ fontSize, color: 'var(--c-error)', fontFamily: 'inherit' }}
        >
          <span>Error: </span>
          {globalError}
        </div>
      )}
      {testCases.map(tc => (
        <div key={tc.id} style={{ fontSize }} className="flex h-[2.5em] items-center px-[0.5em]">
          <div
            style={{ fontSize }}
            className={`w-full min-w-0 overflow-x-auto font-mono whitespace-nowrap ${STATUS_CLASS[tc.status] || 'output-idle'}`}
          >
            {tc.output || ''}
          </div>
        </div>
      ))}
    </div>
  );
}
