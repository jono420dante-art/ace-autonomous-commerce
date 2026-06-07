export default function CandleChart({ data = [] }) {
  const candles = data.length
    ? data
    : Array.from({ length: 48 }, (_, i) => ({
        up: Math.random() > 0.45,
        h: 20 + Math.random() * 80,
      }));

  return (
    <div className="chart-area">
      {candles.map((c, i) => (
        <div
          key={i}
          className={`candle ${c.up ? "up" : "down"}`}
          style={{ height: `${c.h ?? c.height ?? 50}%` }}
          title={c.label || ""}
        />
      ))}
    </div>
  );
}
