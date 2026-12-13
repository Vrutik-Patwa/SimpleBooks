import SideBar from "../Components/SideBar";
import Content_Customers from "../Components/Content_Customers";
import { useTheme } from "../context/themeContext";

const Customers = () => {
  const { theme } = useTheme();

  return (
    <main className={`${theme} h-screen w-full flex relative`}>
      <SideBar />
      <Content_Customers />
    </main>
  );
};

export default Customers;
