import { Suspense, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import Loader from "@/components/common/Loader";

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, search } = useLocation();

  return (
    <div className="min-h-screen">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-h-screen flex-col xl:pl-64 print:pl-0">
        <Navbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 p-4 md:p-6">
          <Suspense fallback={<Loader />}>
            {/* remount on URL change so ?id= screens never show stale form state */}
            <div key={pathname + search} className="space-y-6">
              <Outlet />
            </div>
          </Suspense>
        </main>
        <footer className="no-print px-6 py-4 text-center text-xs">© {new Date().getFullYear()}, Made ❤️ by Ananta Group Pvt. Ltd.</footer>
      </div>
    </div>
  );
}
