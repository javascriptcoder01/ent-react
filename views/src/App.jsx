import { useEffect } from "react";
import AppRoutes from "@/routes/AppRoutes";
import { sessionRequested } from "@/features/auth/authActions";
import { useAppDispatch } from "@/hooks/useAppDispatch";

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(sessionRequested());
  }, [dispatch]);

  return <AppRoutes />;
}
