// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { leaveFor } from "../utilities/leave";
import { billingIs, stripeConfirms, stripeOpened } from "./fakeApi";
import { renderApp, signInAs } from "./renderApp";

vi.mock("../utilities/leave", () => ({ leaveFor: vi.fn() }));

describe("Pricing", () => {
  it("lets a guest try a paid plan without paying", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp("/pricing");

    await user.click(await screen.findByRole("button", { name: "Upgrade to Pro" }));
    const dialog = within(screen.getByRole("dialog", { name: "Upgrade to Pro" }));
    expect(dialog.getByText("This switches the plan without taking a payment.")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Upgrade to Pro" }));

    expect(await screen.findByText("You're on Pro, billed monthly.")).toBeInTheDocument();
    expect(stripeOpened()).toEqual([]);
  });

  it("sends a business of your own to Stripe's checkout", async () => {
    signInAs("admin", { guest: false });
    billingIs("stripe");
    const user = userEvent.setup();
    renderApp("/pricing");

    await user.click(await screen.findByRole("button", { name: "Yearly" }));
    await user.click(screen.getByRole("button", { name: "Upgrade to Business" }));

    expect(stripeOpened()).toEqual([{ page: "checkout", plan: "business", period: "yearly" }]);
    expect(leaveFor).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test");
  });

  it("shows the plan once Stripe confirms the payment", async () => {
    signInAs("admin", { guest: false });
    billingIs("stripe");
    stripeConfirms("pro", "yearly");
    renderApp("/pricing?checkout=success");

    expect(
      await screen.findByText("Payment received. Your plan changes as soon as Stripe confirms it."),
    ).toBeInTheDocument();
    expect(await screen.findByText("Payment received. You're on Pro, billed yearly.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Manage billing on Stripe" })).toBeInTheDocument();
  });

  it("says so when paid plans aren't available yet", async () => {
    signInAs("admin", { guest: false });
    billingIs("off");
    const user = userEvent.setup();
    renderApp("/pricing");

    await user.click(await screen.findByRole("button", { name: "Upgrade to Pro" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Paid plans aren't available yet.");
  });
});
