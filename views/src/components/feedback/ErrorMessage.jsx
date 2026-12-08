const TONES = {
  error: "border-danger/30 bg-danger/10 text-danger",
  success: "border-success/30 bg-success/10 text-success",
  info: "border-info/30 bg-info/10 text-info",
  warning: "border-warning/30 bg-warning/10 text-warning",
};

export default function ErrorMessage({ message, tone = "error", className = "" }) {
  if (!message) return null;
  return (
    <div role="alert" className={`rounded-md border px-4 py-3 ${TONES[tone]} ${className}`}>
      {message}
    </div>
  );
}
