// LoginPage.jsx
import { Navigate, useLocation } from "react-router-dom";
import AuthLayout from "@/components/layouts/AuthLayout";
import { useAppSelector } from "@/hooks/useAppSelector";
import { AUTH_STATUS, HOME_PATH } from "../auth.constants";
import { selectAuthStatus } from "../authSelectors";
import LoginForm from "../components/LoginForm";

export default function LoginPage() {
  const status = useAppSelector(selectAuthStatus);
  const from = useLocation().state?.from;

  if (status === AUTH_STATUS.AUTHENTICATED) {
    return <Navigate to={from && from.pathname !== "/" ? `${from.pathname}${from.search}` : HOME_PATH} replace />;
  }

  return (
    <AuthLayout>
      <h4 className="mb-1 text-xl">Welcome to TrVMe!</h4>
      <p className="mb-6">Fill details to sign-in to your account</p>
      <LoginForm />
    </AuthLayout>
  );
}
