import { Navigate, Outlet } from "react-router-dom";
import { isAuthed } from "./auth";

const PublicRoute = () =>
  isAuthed() ? <Navigate to="/home" replace /> : <Outlet />;

export default PublicRoute;
