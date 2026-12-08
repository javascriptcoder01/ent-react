import { useState } from "react";
import { logoutRequested } from "@/features/auth/authActions";
import { selectUser } from "@/features/auth/authSelectors";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";

export default function Navbar({ onMenu }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const [open, setOpen] = useState(false);
  const avatar = user?.user_image ? `/MyUploads/${user.user_image}` : "/images/1.png";

  return (
    <header className="no-print card sticky top-3 z-20 mx-4 mt-3 flex items-center justify-between px-4 py-2 md:mx-6">
      <button type="button" className="btn btn-icon xl:invisible" onClick={onMenu} aria-label="Open menu">
        <i className="bx bx-menu" />
      </button>
      <div className="relative">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="User menu" className="flex items-center gap-3">
          <span className="hidden text-right sm:block">
            <span className="block font-semibold text-heading">{user?.name || "Guest"}</span>
            <span className="block text-xs">{user?.username || "User"}</span>
          </span>
          <img src={avatar} alt="" className="size-10 rounded-full object-cover ring-2 ring-success/60" />
        </button>
        {open && (
          <>
            <div className="fixed inset-0" onClick={() => setOpen(false)} />
            <div className="card absolute right-0 mt-2 w-44 p-1 shadow-lg">
              <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 hover:bg-body" onClick={() => dispatch(logoutRequested())}>
                <i className="bx bx-power-off text-lg" /> Log Out
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
