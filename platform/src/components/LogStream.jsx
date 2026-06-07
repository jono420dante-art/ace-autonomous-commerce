export default function LogStream({ lines = [] }) {
  return (
    <div className="terminal-log">
      {lines.length === 0 && <div className="warn">[ACE] awaiting engine logs...</div>}
      {lines.map((line, i) => {
        const cls = line.includes("ERROR") || line.includes("FAIL")
          ? "err"
          : line.includes("WARN") || line.includes("arb")
            ? "warn"
            : "";
        return (
          <div key={i} className={cls}>
            {line}
          </div>
        );
      })}
    </div>
  );
}
