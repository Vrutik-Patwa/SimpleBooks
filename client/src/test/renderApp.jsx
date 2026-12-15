import { render } from "@testing-library/react";
import { NextUIProvider } from "@nextui-org/react";
import App from "../App";

// The whole app at a URL, started the way main.jsx starts it
export const renderApp = (path) => {
  window.history.pushState({}, "", path);
  return render(
    <NextUIProvider>
      <App />
    </NextUIProvider>,
  );
};

// What the Guest user and Guest admin buttons save
export const signInAs = (role) => {
  localStorage.setItem("token", "guest");
  localStorage.setItem("simplebooks-user", role === "admin" ? "Guest Admin" : "Guest User");
  localStorage.setItem("simplebooks-role", role);
};
