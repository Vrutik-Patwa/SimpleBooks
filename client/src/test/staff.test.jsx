// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp, signInAs } from "./renderApp";

const openDialog = async (user, button, name) => {
  await user.click(await screen.findByRole("button", { name: button }));
  return within(screen.getByRole("dialog", { name }));
};

describe("Staff", () => {
  it("lets an admin add someone and share an invite link with them", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp("/profile");

    const form = await openDialog(user, "+ Add staff member", "Add staff member");
    await user.click(form.getByRole("button", { name: "Add" }));
    expect(form.getByText("Name is required")).toBeInTheDocument();
    expect(form.getByText("Email is required")).toBeInTheDocument();

    await user.type(form.getByLabelText(/^Name/), "Meena Iyer");
    await user.type(form.getByLabelText(/^Email/), "Meena@Example.com");
    await user.click(form.getByRole("button", { name: "Add" }));

    const invite = within(await screen.findByRole("dialog", { name: "Invite Meena Iyer" }));
    expect(invite.getByLabelText("Invite link")).toHaveValue(
      `${window.location.origin}/join?email=meena%40example.com&token=valid-token`,
    );
    expect(invite.getByRole("link", { name: "Send on WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/?text="),
    );
    expect(invite.getByText("Guests can't send emails, so copy the link or send it on WhatsApp.")).toBeInTheDocument();
    expect(invite.queryByRole("button", { name: /^Email it/ })).not.toBeInTheDocument();
    await user.click(invite.getByRole("button", { name: "Close" }));
    expect(within(screen.getByText("Meena Iyer").closest("li")).getByText("Invited")).toBeInTheDocument();
  });

  it("emails the invite from a company of your own, and emails it again when asked", async () => {
    signInAs("admin", { guest: false });
    const user = userEvent.setup();
    renderApp("/profile");

    const form = await openDialog(user, "+ Add staff member", "Add staff member");
    await user.type(form.getByLabelText(/^Name/), "Meena Iyer");
    await user.type(form.getByLabelText(/^Email/), "meena@example.com");
    await user.click(form.getByRole("button", { name: "Add" }));
    const invite = within(await screen.findByRole("dialog", { name: "Invite Meena Iyer" }));
    expect(invite.getByText("We've emailed this link to meena@example.com.")).toBeInTheDocument();
    await user.click(invite.getByRole("button", { name: "Close" }));

    const priyasRow = within(screen.getByText("Priya Nair").closest("li"));
    await user.click(priyasRow.getByRole("button", { name: "Invite link" }));
    const priya = within(await screen.findByRole("dialog", { name: "Invite Priya Nair" }));
    expect(priya.queryByRole("status")).not.toBeInTheDocument();
    await user.click(priya.getByRole("button", { name: "Email it to Priya Nair" }));
    expect(await priya.findByText("We've emailed this link to priya@example.com.")).toBeInTheDocument();
    expect(priya.getByRole("button", { name: "Email it again" })).toBeInTheDocument();
  });

  it("lets an admin give someone a password instead, and remove people but not themselves", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp("/profile");

    const form = await openDialog(user, "+ Add staff member", "Add staff member");
    await user.type(form.getByLabelText(/^Name/), "Anil Kumar");
    await user.type(form.getByLabelText(/^Email/), "anil@example.com");
    await user.type(form.getByLabelText(/^Password/), "short");
    await user.click(form.getByRole("button", { name: "Add" }));
    expect(
      form.getByText("At least 8 characters, with a capital letter, a small letter and a number"),
    ).toBeInTheDocument();
    await user.clear(form.getByLabelText(/^Password/));
    await user.type(form.getByLabelText(/^Password/), "Counter24");
    await user.click(form.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Anil Kumar can sign in now.")).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "Remove Guest Admin" })).not.toBeInTheDocument();
    const confirm = await openDialog(user, "Remove Priya Nair", "Remove Priya Nair?");
    await user.click(confirm.getByRole("button", { name: "Remove" }));
    expect(screen.queryByText("Priya Nair")).not.toBeInTheDocument();
  });

  it("lets someone with an invite link choose a password and come in", async () => {
    const user = userEvent.setup();
    renderApp("/join?email=priya%40example.com&token=valid-token");

    expect(await screen.findByRole("heading", { name: "Join Shree Office Supplies" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Password"), "Ledger2026");
    await user.type(screen.getByLabelText("Confirm password"), "Ledger2026");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(await screen.findByRole("heading", { name: "To do today" })).toBeInTheDocument();
  });

  it("explains when an invite link no longer works", async () => {
    renderApp("/join?email=priya%40example.com&token=old-token");

    expect(
      await screen.findByText("This invite link has expired or was already used. Ask your admin for a new one."),
    ).toBeInTheDocument();
  });
});
