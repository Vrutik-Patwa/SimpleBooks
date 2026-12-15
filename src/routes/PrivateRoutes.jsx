import { Navigate, Outlet } from "react-router-dom";
import { isAuthed } from "./auth";

const PrivateRoute = () =>
  isAuthed() ? <Outlet /> : <Navigate to="/signin" replace />;

export default PrivateRoute;
