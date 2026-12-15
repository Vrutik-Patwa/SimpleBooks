import { render } from "@testing-library/react";
import { NextUIProvider } from "@nextui-org/react";
import App from "../App";

export { signInAs, signOut } from "./fakeApi";

// The whole app at a URL, started the way main.jsx starts it
export const renderApp = (path) => {
  window.history.pushState({}, "", path);
  return render(
    <NextUIProvider>
      <App />
    </NextUIProvider>,
  );
};
