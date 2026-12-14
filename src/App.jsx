import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { ThemeProvider } from "./context/themeContext";
import { DataProvider } from "./context/DataContext";
import ChatBot from "./Components/ChatBot";

import PrivateRoute from "./routes/PrivateRoutes";
import PublicRoute from "./routes/PublicRoute";

// Public pages
import Signin from "./pages/Signin";
import Pricing from "./pages/Pricing";
import Features from "./pages/Features";
import Customers from "./pages/Customers";
import NotFound from "./pages/NotFound";

// Private pages
import HomePage from "./pages/LoggedIn/HomePage";
import DashboardPage from "./pages/LoggedIn/DashBoardPage";
import CustomersPage from "./pages/LoggedIn/CustomersPage";
import InventoryPage from "./pages/LoggedIn/InventoryPage";
import InvoicesPage from "./pages/LoggedIn/InvoicesPage";
import SuppliersPage from "./pages/LoggedIn/SuppliersPage";
import ProfilePage from "./pages/LoggedIn/ProfilePage";

// Same URL, different page depending on login
const CustomersRoute = () =>
  localStorage.getItem("token") ? <CustomersPage /> : <Customers />;

function App() {
  return (
    <ThemeProvider>
      <DataProvider>
        <BrowserRouter>
          <Routes>
            {/* Logged-out routes */}
            <Route element={<PublicRoute />}>
              <Route path="/signin" element={<Signin />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/features" element={<Features />} />
            </Route>

            {/* Logged-in routes */}
            <Route element={<PrivateRoute />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/invoicing" element={<InvoicesPage />} />
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="/customers" element={<CustomersRoute />} />
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <ChatBot />
        </BrowserRouter>
      </DataProvider>
    </ThemeProvider>
  );
}

export default App;
