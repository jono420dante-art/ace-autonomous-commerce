export default function StatCard({ label, value, color = "lime" }) {
  return (
    <div className="card">
      <div className="card-label">{label}</div>
      <div className={`card-value ${color}`}>{value}</div>
    </div>
  );
}
