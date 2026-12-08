// items: [[label, value]]
export default function DetailList({ items, className = "grid-cols-2 md:grid-cols-4" }) {
  return (
    <dl className={`grid gap-4 ${className}`}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="label">{label}</dt>
          <dd className="break-words text-heading">{value || value === 0 ? value : "N/A"}</dd>
        </div>
      ))}
    </dl>
  );
}
