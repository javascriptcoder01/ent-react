const TONES = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success/15 text-success",
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/15 text-info",
  neutral: "bg-body text-text",
};

export default function Badge({ tone = "neutral", children }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium uppercase ${TONES[tone] ?? TONES.neutral}`}>{children}</span>;
}
