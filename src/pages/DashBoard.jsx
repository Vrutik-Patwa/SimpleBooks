import NavBar from "../Components/NavBar";
import Content from "../Components/Content";
import { useState } from "react";
import { useTheme } from "../context/themeContext";
import Features from "../Components/DashBoardFeatures";
const Dashboard = () => {
  const { theme } = useTheme();
  return (
    <div
      className={`flex flex-col flex-wrap min-h-screen w-auto bg-background text-foreground ${theme}`}
    >
      <NavBar />
      <Features />
    </div>
  );
};

export default Dashboard;
