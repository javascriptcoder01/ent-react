import { Link } from "react-router-dom";

export default function ModuleCard({ group }) {
  return (
    <div className="card card-body">
      <h5 className="mb-3 flex items-center gap-2 text-base">
        <i className={`bx ${group.icon} text-xl text-primary`} /> {group.name}
      </h5>
      <ul className="space-y-1">
        {group.items.map((item) => (
          <li key={item.key}>
            <Link to={item.href} className="text-primary hover:underline">{item.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
