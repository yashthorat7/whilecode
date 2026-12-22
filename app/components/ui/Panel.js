export default function Panel({ children, className = '', header, actions, ...props }) {
  return (
    <div {...props} className={`panel relative ${className}`}>
      {header ? (
        <div className="panel-header">
          <span>{header}</span>
          <div className="panel-actions">{actions}</div>
        </div>
      ) : (
        actions && <div className="panel-actions absolute top-2 right-2 z-30">{actions}</div>
      )}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
