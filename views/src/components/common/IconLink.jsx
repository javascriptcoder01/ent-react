import { Link } from "react-router-dom";

export default function IconLink({ to, icon, label, solid = false }) {
  return (
    <Link to={to} title={label} aria-label={label} className={`btn ${solid ? "btn-primary btn-sm" : "btn-icon"}`}>
      <i className={`bx ${icon}`} />
    </Link>
  );
}
