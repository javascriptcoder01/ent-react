const VARIANTS = {
  primary: "btn-primary",
  success: "btn-success",
  danger: "btn-danger",
  label: "btn-label",
  outline: "btn-outline",
  icon: "btn-icon",
};

export default function Button({ variant = "primary", size, icon, loading, className = "", children, type = "button", ...props }) {
  return (
    <button
      type={type}
      className={`btn ${VARIANTS[variant]} ${size === "sm" ? "btn-sm" : ""} ${className}`}
      {...props}
      disabled={props.disabled || loading}
    >
      {loading ? <i className="bx bx-loader-alt animate-spin" /> : icon && <i className={`bx ${icon}`} />}
      {children}
    </button>
  );
}
