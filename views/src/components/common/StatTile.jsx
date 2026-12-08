export default function StatTile({ value, label }) {
  return (
    <div className="min-w-28 rounded-md bg-primary-soft px-5 py-3">
      <p className="text-2xl font-semibold text-primary">{value}</p>
      <p className="text-xs tracking-wide uppercase">{label}</p>
    </div>
  );
}
