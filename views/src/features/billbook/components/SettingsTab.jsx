import AccountManager from "./AccountManager";
import CategoryManager from "./CategoryManager";
import DeletedEntries from "./DeletedEntries";

// Admin only: categories and accounts (side by side on very wide screens), deleted entries below
export default function SettingsTab({ periodLabel }) {
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 2xl:grid-cols-2">
        <CategoryManager />
        <AccountManager />
      </div>
      <DeletedEntries periodLabel={periodLabel} />
    </div>
  );
}
