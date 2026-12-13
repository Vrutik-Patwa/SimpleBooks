// import HomeLayout from "./pages/Home";
import Customers from "./pages/Customers";
import Home from "./pages/Home";
import Invoicing from "./pages/Invoicing";
import { ThemeProvider } from "./context/themeContext";
import Signin from "./pages/Signin";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/DashBoard";
import Pricing from "./pages/Pricing";
import Features from "./pages/Features";
import Inventory from "./pages/Inventory";
import SuppliersPage from "./pages/LoggedIn/SuppliersPage";
import DashboardPage from "./pages/LoggedIn/DashBoardPage";
import HomePage from "./pages/LoggedIn/HomePage";
import InventoryPage from "./pages/LoggedIn/InventoryPage";
import InvoicesPage from "./pages/LoggedIn/InvoicesPage";
import { DataProvider } from "./context/dataContext";
function App() {
  return (
    <ThemeProvider>
      <DataProvider>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/signin" element={<Signin />} />
          <Route path="/invoicing" element={<InvoicesPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/features" element={<Features />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/suppliers" element={<SuppliersPage />} />
        </Routes>
      </DataProvider>
    </ThemeProvider>
  );
}

export default App;
