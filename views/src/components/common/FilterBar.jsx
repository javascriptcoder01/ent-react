export default function FilterBar({ children }) {
  return <div className="grid grid-cols-2 gap-3 border-b border-border px-5 py-4 md:grid-cols-4 xl:grid-cols-6">{children}</div>;
}
