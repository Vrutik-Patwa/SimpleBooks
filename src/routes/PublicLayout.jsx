import { Suspense } from "react";
import NavBar from "../Components/NavBar";
import { useTheme } from "../context/themeContext";

// Top navigation and theme for logged-out pages that do not bring their own.
const PublicLayout = ({ children }) => {
  const { theme } = useTheme();

  return (
    <div
      className={`flex min-h-screen flex-col bg-background text-foreground ${theme}`}
    >
      <NavBar />
      <div className="flex flex-1 flex-col">
        <Suspense fallback={null}>{children}</Suspense>
      </div>
    </div>
  );
};

export default PublicLayout;
