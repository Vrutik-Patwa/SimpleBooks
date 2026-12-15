// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp, signOut } from "./renderApp";

const form = () => within(document.querySelector("form"));

describe("Signing in", () => {
  it("lets a guest straight in", async () => {
    const user = userEvent.setup();
    renderApp("/signin");

    await user.click(await screen.findByRole("button", { name: "Guest admin" }));
    expect(await screen.findByRole("heading", { name: "To do today" })).toBeInTheDocument();
  });

  it("shows what is missing", async () => {
    const user = userEvent.setup();
    renderApp("/signin");

    await screen.findByRole("heading", { name: "Welcome back" });
    await user.click(form().getByRole("button", { name: "Sign in" }));
    expect(await form().findAllByText("Required")).toHaveLength(2);
  });

  it("signs up, then signs in again with the same password only", async () => {
    const user = userEvent.setup();
    renderApp("/signup");

    await user.type(await screen.findByLabelText("Company name"), "Asha Traders");
    await user.type(screen.getByLabelText("Email"), "asha.traders@example.com");
    await user.type(screen.getByLabelText("Password"), "Secret12");
    await user.type(screen.getByLabelText("Phone number"), "9876543210");
    await user.click(screen.getByRole("checkbox", { name: /terms of service/ }));
    await user.click(screen.getByRole("button", { name: "Start free trial" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /, Asha$/ }),
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Log out" })[0]);
    await screen.findByRole("heading", { name: "Welcome back" });
    await user.type(form().getByLabelText("Email"), "asha.traders@example.com");
    await user.type(form().getByLabelText("Password"), "Secret34");
    await user.click(form().getByRole("button", { name: "Sign in" }));
    expect(await form().findByRole("alert")).toHaveTextContent("Wrong email or password");

    await user.clear(form().getByLabelText("Password"));
    await user.type(form().getByLabelText("Password"), "Secret12");
    await user.click(form().getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /, Asha$/ }),
    ).toBeInTheDocument();
  });

  it("won't create a second account with the same email", async () => {
    const user = userEvent.setup();
    const signUp = async () => {
      await user.type(await screen.findByLabelText("Company name"), "Asha Stores");
      await user.type(screen.getByLabelText("Email"), "asha@example.com");
      await user.type(screen.getByLabelText("Password"), "Secret12");
      await user.type(screen.getByLabelText("Phone number"), "9876543210");
      await user.click(screen.getByRole("checkbox", { name: /terms of service/ }));
      await user.click(screen.getByRole("button", { name: "Start free trial" }));
    };

    const { unmount } = renderApp("/signup");
    await signUp();
    await screen.findByRole("heading", { name: "To do today" });
    unmount();
    signOut();

    renderApp("/signup");
    await signUp();
    expect(
      await screen.findByText("An account with this email already exists. Sign in instead."),
    ).toBeInTheDocument();
  });
});
