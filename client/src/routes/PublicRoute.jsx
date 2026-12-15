import { Navigate, Outlet } from "react-router-dom";
import { useSession } from "../context/SessionContext";

// Signing in or up on one of these pages lands here too, which sends the new user into the app
const PublicRoute = () => {
  const { user, loading } = useSession();
  if (loading) return null;
  return user ? <Navigate to="/home" replace /> : <Outlet />;
};

export default PublicRoute;
