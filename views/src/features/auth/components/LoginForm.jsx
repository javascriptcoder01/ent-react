// LoginForm.jsx
import { useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { loginRequested, logoutEverywhereRequested } from "../authActions";
import { selectAuth } from "../authSelectors";

export default function LoginForm() {
  const dispatch = useAppDispatch();
  const { submitting, error, lockedUsername } = useAppSelector(selectAuth);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    dispatch(loginRequested({ username, password }));
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorMessage message={error} />
      <Input label="Username" placeholder="Enter your username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
      <div className="relative">
        <Input label="Password" type={visible ? "text" : "password"} placeholder="············" autoComplete="current-password" inputClassName="pr-10" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="button" className="absolute right-3 bottom-2 text-lg" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
          <i className={`bx ${visible ? "bx-show" : "bx-hide"}`} />
        </button>
      </div>
      {lockedUsername && (
        <Button variant="danger" size="sm" icon="bx-power-off" onClick={() => dispatch(logoutEverywhereRequested(lockedUsername))}>
          Log Out From Everywhere
        </Button>
      )}
      <Button type="submit" className="w-full" loading={submitting}>Login</Button>
    </form>
  );
}
