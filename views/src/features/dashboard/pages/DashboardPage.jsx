import ModuleCard from "../components/ModuleCard";
import EmptyState from "@/components/feedback/EmptyState";
import { selectPermissions, selectUser } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";
import { buildMenu } from "@/routes/routeConfig";

export default function DashboardPage() {
  const user = useAppSelector(selectUser);
  const menu = buildMenu(useAppSelector(selectPermissions));

  return (
    <>
      <h4 className="text-xl">Welcome, {user?.name}</h4>
      {menu.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {menu.map((group) => <ModuleCard key={group.key} group={group} />)}
        </div>
      ) : (
        <EmptyState message="No modules have been assigned to you yet." />
      )}
    </>
  );
}
