import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loader from "@/components/common/Loader";
import { AUTH_STATUS } from "@/features/auth/auth.constants";
import { selectAuthStatus } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";

export default function ProtectedRoute() {
  const status = useAppSelector(selectAuthStatus);
  const location = useLocation();

  if (status === AUTH_STATUS.CHECKING) return <Loader fullScreen />;
  if (status !== AUTH_STATUS.AUTHENTICATED) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
