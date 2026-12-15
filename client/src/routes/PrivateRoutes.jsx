import { Navigate, Outlet } from "react-router-dom";
import { useSession } from "../context/SessionContext";

const PrivateRoute = () => {
  const { user, loading } = useSession();
  if (loading) return null;
  return user ? <Outlet /> : <Navigate to="/signin" replace />;
};

export default PrivateRoute;
