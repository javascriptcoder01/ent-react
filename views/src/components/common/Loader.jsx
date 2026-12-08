export default function Loader({ label = "Loading...", fullScreen = false }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-3 p-8 ${fullScreen ? "min-h-screen" : ""}`}>
      <span className="size-6 animate-spin rounded-full border-4 border-primary-soft border-t-primary" />
      <span>{label}</span>
    </div>
  );
}
