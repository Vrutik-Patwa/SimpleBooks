import { useNavigate } from "react-router-dom";

const USER_KEY = "simplebooks-user";
const EMAIL_KEY = "simplebooks-email";

export const isAuthed = () => Boolean(localStorage.getItem("token"));

export const currentUserName = () => localStorage.getItem(USER_KEY) || "User";

export const currentUserEmail = () => localStorage.getItem(EMAIL_KEY);

export const saveSession = (token, name, email) => {
  localStorage.setItem("token", token);
  localStorage.setItem(USER_KEY, name);
  if (email) localStorage.setItem(EMAIL_KEY, email);
  else localStorage.removeItem(EMAIL_KEY);
};

export const useLogout = () => {
  const navigate = useNavigate();
  return () => {
    localStorage.removeItem("token");
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(EMAIL_KEY);
    navigate("/signin", { replace: true });
  };
};
