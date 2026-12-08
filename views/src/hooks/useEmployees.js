import { useEffect } from "react";
import { userActions } from "@/features/users/userSlice";
import { selectEmployees, selectEmployeesError, selectEmployeesLoading } from "@/features/users/userSelectors";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";

export function useEmployees() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(userActions.employeesRequested());
  }, [dispatch]);

  return {
    employees: useAppSelector(selectEmployees),
    loading: useAppSelector(selectEmployeesLoading),
    error: useAppSelector(selectEmployeesError),
  };
}
