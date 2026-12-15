// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp, signInAs } from "./renderApp";

const inDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
};

const openInvoice = async (user, id) => {
  await user.click((await screen.findAllByRole("button", { name: `View ${id}` }))[0]);
  return within(screen.getByRole("dialog", { name: id }));
};

describe("New invoice", () => {
  it("checks the form, adds GST, and takes the items out of stock", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp("/invoicing");

    await user.click(await screen.findByRole("button", { name: "+ New invoice" }));
    let form = within(screen.getByRole("dialog", { name: "New invoice" }));
    await user.click(form.getByRole("button", { name: "Save invoice" }));
    expect(form.getByText("Select a customer", { selector: "span" })).toBeInTheDocument();
    expect(form.getByText("Pick a due date")).toBeInTheDocument();
    expect(form.getByText("Select a product", { selector: "span" })).toBeInTheDocument();

    await user.selectOptions(form.getByRole("combobox", { name: /^Customer/ }), "Mehta Stores");
    fireEvent.change(form.getByLabelText(/^Due date/), { target: { value: inDays(15) } });
    await user.selectOptions(form.getByRole("combobox", { name: "Product 1" }), "Printer Ink (3 left)");
    const quantity = form.getByRole("spinbutton", { name: "Quantity 1" });
    await user.clear(quantity);
    await user.type(quantity, "5");
    expect(form.getByText("Only 3 of Printer Ink in stock")).toBeInTheDocument();

    await user.clear(quantity);
    await user.type(quantity, "2");
    expect(form.queryByText(/in stock$/)).not.toBeInTheDocument();
    // ₹1,300 plus 9% CGST and 9% SGST
    expect(form.getAllByText("₹117.00")).toHaveLength(2);
    expect(form.getByText("₹1,534.00")).toBeInTheDocument();

    await user.click(form.getByRole("button", { name: "Save invoice" }));
    expect(screen.queryByRole("dialog", { name: "New invoice" })).not.toBeInTheDocument();
    expect((await screen.findAllByText("INV-1045")).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "+ New invoice" }));
    form = within(screen.getByRole("dialog", { name: "New invoice" }));
    expect(form.getByRole("option", { name: "Printer Ink (1 left)" })).toBeInTheDocument();
  });
});

describe("Payments", () => {
  it("records part of the amount and shows what is still due", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp("/invoicing");

    const invoice = await openInvoice(user, "INV-1044");
    expect(invoice.getByText("Pending")).toBeInTheDocument();
    await user.click(invoice.getByRole("button", { name: "Record payment" }));
    const amount = invoice.getByRole("spinbutton", { name: /^Amount received/ });
    expect(amount).toHaveValue(2360);

    await user.clear(amount);
    await user.type(amount, "5000");
    await user.click(invoice.getByRole("button", { name: "Save payment" }));
    expect(invoice.getByText("More than what is still due")).toBeInTheDocument();

    await user.clear(amount);
    await user.type(amount, "1000");
    await user.selectOptions(invoice.getByRole("combobox", { name: /^Paid by/ }), "Cash");
    await user.click(invoice.getByRole("button", { name: "Save payment" }));

    expect(invoice.getByText("Part paid")).toBeInTheDocument();
    expect(invoice.getByText("Balance due ₹1,360.00")).toBeInTheDocument();
    expect(invoice.getByText("Payments received")).toBeInTheDocument();
    expect(invoice.getByText(/ · Cash$/)).toBeInTheDocument();
    expect(invoice.getByText("Rupees Two Thousand Three Hundred Sixty Only", { exact: false })).toBeInTheDocument();

    await user.click(invoice.getByRole("button", { name: "Record payment" }));
    expect(invoice.getByRole("spinbutton", { name: /^Amount received/ })).toHaveValue(1360);
    await user.click(invoice.getByRole("button", { name: "Save payment" }));
    expect(invoice.getByText("Paid")).toBeInTheDocument();
    expect(invoice.queryByRole("button", { name: "Record payment" })).not.toBeInTheDocument();
  });

  it("lets staff see payments but not record them", async () => {
    signInAs("staff");
    const user = userEvent.setup();
    renderApp("/invoicing");

    const invoice = await openInvoice(user, "INV-1043");
    expect(invoice.getByText("Part paid")).toBeInTheDocument();
    expect(invoice.getByText("Balance due ₹5,030.00")).toBeInTheDocument();
    expect(invoice.getByRole("link", { name: "Send WhatsApp reminder" })).toBeInTheDocument();
    expect(invoice.queryByRole("button", { name: "Record payment" })).not.toBeInTheDocument();
    expect(invoice.queryByRole("button", { name: /^Remove payment/ })).not.toBeInTheDocument();
  });
});
