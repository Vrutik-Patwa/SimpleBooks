// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { api } from "./fakeApi";
import { renderApp, signOut } from "./renderApp";

describe("Forgot password", () => {
  it("asks for an emailed link without saying whether the account exists", async () => {
    const user = userEvent.setup();
    renderApp("/signin");

    await user.type(await screen.findByLabelText("Email"), "asha@example.com");
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByLabelText("Email")).toHaveValue("asha@example.com");
    await user.click(dialog.getByRole("button", { name: "Send link" }));

    expect(
      await dialog.findByText(
        "If asha@example.com has a SimpleBooks account, we've emailed it a link to choose a new password. The link works for 2 hours.",
      ),
    ).toBeInTheDocument();
  });

  it("lets someone choose a new password from the emailed link and come in", async () => {
    await api.signUp({ email: "asha@example.com", password: "Secret12" });
    signOut();
    const user = userEvent.setup();
    renderApp("/reset-password?email=asha%40example.com&token=valid-reset");

    expect(await screen.findByRole("heading", { name: "Choose a new password" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("New password"), "Fresh2026");
    await user.type(screen.getByLabelText("Confirm password"), "Fresh2026");
    await user.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByRole("heading", { name: "To do today" })).toBeInTheDocument();
  });

  it("explains when a reset link no longer works", async () => {
    renderApp("/reset-password?email=asha%40example.com&token=old-token");

    expect(
      await screen.findByText("This link has expired or was already used. Ask for a new one."),
    ).toBeInTheDocument();
  });
});
