import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import { ThemeProvider } from "./context/themeContext";
import { DataProvider, useData } from "./context/DataContext";
import { LanguageProvider } from "./context/LanguageContext";
import { SessionProvider, useSession } from "./context/SessionContext";
import { t } from "./i18n";
import ErrorBoundary from "./Components/ErrorBoundary";
import PublicLayout from "./routes/PublicLayout";
import SidebarLayout from "./routes/SidebarLayout";

import PrivateRoute from "./routes/PrivateRoutes";
import PublicRoute from "./routes/PublicRoute";

// Pages load the first time they are opened, so the first visit downloads less
const ChatBot = lazy(() => import("./Components/ChatBot"));

// Logged-out pages
const Signin = lazy(() => import("./pages/Signin"));
const Signup = lazy(() => import("./pages/Signup"));
const CompleteSignup = lazy(() => import("./pages/CompleteSignup"));
const Join = lazy(() => import("./pages/Join"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Features = lazy(() => import("./pages/Features"));
const Home = lazy(() => import("./pages/Home"));
const Inventory = lazy(() => import("./pages/Inventory"));
const Invoicing = lazy(() => import("./pages/Invoicing"));
const Customers = lazy(() => import("./pages/Customers"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Logged-in pages
const HomePage = lazy(() => import("./pages/LoggedIn/HomePage"));
const DashboardPage = lazy(() => import("./pages/LoggedIn/DashBoardPage"));
const CustomersPage = lazy(() => import("./pages/LoggedIn/CustomersPage"));
const InventoryPage = lazy(() => import("./pages/LoggedIn/InventoryPage"));
const InvoicesPage = lazy(() => import("./pages/LoggedIn/InvoicesPage"));
const SuppliersPage = lazy(() => import("./pages/LoggedIn/SuppliersPage"));
const ProfilePage = lazy(() => import("./pages/LoggedIn/ProfilePage"));
const PricingPage = lazy(() => import("./pages/LoggedIn/PricingPage"));

// These pages have no navbar of their own.
const guestPreview = (Page) => {
  const Preview = () => (
    <PublicLayout>
      <Page />
    </PublicLayout>
  );
  return Preview;
};

const GuestSignin = guestPreview(Signin);
const GuestSignup = guestPreview(Signup);
const GuestCompleteSignup = guestPreview(CompleteSignup);
const GuestJoin = guestPreview(Join);
const GuestResetPassword = guestPreview(ResetPassword);
const GuestHome = guestPreview(Home);
const GuestInventory = guestPreview(Inventory);
const GuestInvoicing = guestPreview(Invoicing);
const GuestCustomers = guestPreview(Customers);
const GuestPricing = guestPreview(Pricing);
const GuestFeatures = guestPreview(Features);

// Same URL, different page, once the server has said whether anyone is signed in
const GuestOrUser = ({ guest, user }) => {
  const session = useSession();
  if (session.loading) return null;
  return session.user ? user : guest;
};

const AdminOnly = ({ children }) =>
  useData().isAdmin ? children : <Navigate to="/home" replace />;

const titles = {
  "/": "Home",
  "/home": "Home",
  "/dashboard": "Dashboard",
  "/invoicing": "Invoices",
  "/inventory": "Inventory",
  "/customers": "Customers",
  "/suppliers": "Suppliers",
  "/profile": "Profile",
  "/signin": "Sign in",
  "/signup": "Sign up",
  "/signup/company": "Sign up",
  "/join": "Join",
  "/reset-password": "Reset your password",
  "/pricing": "Pricing",
  "/features": "Features",
};

const AppRoutes = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `${t(titles[pathname] ?? "Page not found")} · SimpleBooks`;
  }, [pathname]);

  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={null}>
        <Routes>
          {/* Logged-out only. Signed-in visitors are sent into the app. */}
          <Route element={<PublicRoute />}>
            <Route path="/signin" element={<GuestSignin />} />
            <Route path="/signup" element={<GuestSignup />} />
            <Route path="/signup/company" element={<GuestCompleteSignup />} />
            <Route path="/join" element={<GuestJoin />} />
            <Route path="/reset-password" element={<GuestResetPassword />} />
            <Route path="/features" element={<GuestFeatures />} />
          </Route>

          <Route element={<SidebarLayout />}>
            {/* Logged-in only. Guests are sent to sign in. */}
            <Route element={<PrivateRoute />}>
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Shared URLs from the marketing nav and the app sidebar. */}
            <Route
              path="/home"
              element={<GuestOrUser guest={<GuestHome />} user={<HomePage />} />}
            />
            <Route
              path="/dashboard"
              element={
                <GuestOrUser
                  guest={<GuestFeatures />}
                  user={<DashboardPage />}
                />
              }
            />
            <Route
              path="/inventory"
              element={
                <GuestOrUser
                  guest={<GuestInventory />}
                  user={<InventoryPage />}
                />
              }
            />
            <Route
              path="/invoicing"
              element={
                <GuestOrUser
                  guest={<GuestInvoicing />}
                  user={<InvoicesPage />}
                />
              }
            />
            <Route
              path="/customers"
              element={
                <GuestOrUser
                  guest={<GuestCustomers />}
                  user={<CustomersPage />}
                />
              }
            />
            <Route
              path="/pricing"
              element={
                <GuestOrUser
                  guest={<GuestPricing />}
                  user={
                    <AdminOnly>
                      <PricingPage />
                    </AdminOnly>
                  }
                />
              }
            />
          </Route>

          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Suspense fallback={null}>
        <ChatBot />
      </Suspense>
    </ErrorBoundary>
  );
};

function App() {
  return (
    <ThemeProvider>
      <SessionProvider>
        <DataProvider>
          <LanguageProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </LanguageProvider>
        </DataProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}

export default App;
