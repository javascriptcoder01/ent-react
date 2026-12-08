import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { store } from "./store";
import { setSessionExpiredHandler } from "@/api/interceptors/responseInterceptor";
import { AUTH_STATUS } from "@/features/auth/auth.constants";
import { authReducerActions } from "@/features/auth/authSlice";
import Toaster from "@/components/feedback/Toaster";

setSessionExpiredHandler(() => {
  if (store.getState().auth.status === AUTH_STATUS.AUTHENTICATED) store.dispatch(authReducerActions.signedOut());
});

export default function AppProviders({ children }) {
  return (
    <Provider store={store}>
      <BrowserRouter>{children}</BrowserRouter>
      <Toaster />
    </Provider>
  );
}
