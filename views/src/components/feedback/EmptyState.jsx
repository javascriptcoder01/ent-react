export default function EmptyState({ message = "No records found", icon = "bx-folder-open" }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      <i className={`bx ${icon} text-4xl text-border`} />
      <p>{message}</p>
    </div>
  );
}
