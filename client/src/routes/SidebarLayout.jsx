import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import SideBar from "../Components/SideBar";
import { useSession } from "../context/SessionContext";
import { useTheme } from "../context/themeContext";

// One sidebar for every signed-in page, so it keeps its state when you switch pages.
const SidebarLayout = () => {
  const { user } = useSession();
  const { theme } = useTheme();

  if (!user) return <Outlet />;

  return (
    <div className={`${theme} flex h-screen w-full`}>
      <SideBar />
      {/* Keeps the sidebar on screen while the next page loads */}
      <Suspense
        fallback={<div className="flex-1 bg-slate-50 dark:bg-slate-950" />}
      >
        <Outlet />
      </Suspense>
    </div>
  );
};

export default SidebarLayout;
